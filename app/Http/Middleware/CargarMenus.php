<?php
namespace App\Http\Middleware;

  use Closure;
  use Illuminate\Http\Request;
  use Symfony\Component\HttpFoundation\Response;
  use Illuminate\Support\Facades\View;
  use Illuminate\Support\Facades\Auth;
  use Illuminate\Support\Facades\DB;
  use App\Models\Permisos;
  use App\Services\AccesoSolicitudVacaciones;

  class CargarMenus
  {
      public function handle(Request $request, Closure $next): Response
      {
          if (Auth::check()) {
              $permisos = Permisos::getPermissionsByRole(Auth::user()->tipo_rol);

              // El módulo de vacaciones es exclusivo de GERENCIA (TIPO_CARG 05).
              $accesoSolicitudVacaciones = app(AccesoSolicitudVacaciones::class)->usuarioAutorizado();
              View::share('mostrarPopupVacaciones', $accesoSolicitudVacaciones);
              session(['mostrarPopupVacaciones' => $accesoSolicitudVacaciones]);

              $configMenu = (array) config('solicitud_vacaciones.menu', []);
              if ($accesoSolicitudVacaciones) {
                  $permisos = $this->inyectarMenuVacaciones($permisos, $configMenu);
              } else {
                  $permisos = $this->quitarMenuVacaciones($permisos, $configMenu);
              }

              View::share('permisos', $permisos);
              session(['permisos' => $permisos]); // mantiene RoutingController funcionando

              $nombreRol = DB::table('sw_roles')
                  ->where('codigo', Auth::user()->tipo_rol)
                  ->value('nombre');
              $rolSinNotificacionesDj = mb_strtoupper(trim((string) $nombreRol))
                  === mb_strtoupper(trim((string) config('report_access.role_without_dj_notifications')));
              View::share('ocultarNotificacionesDj', $rolSinNotificacionesDj);

              // Funcionalidades del rol (exento_validaciones, cambiar_tipo_personal, etc.)
              try {
                  $funcionalidades = DB::select(
                      'SELECT f.nombre FROM sw_funcionalidades f
                       INNER JOIN sw_roles_funcionalidades rf ON f.codigo = rf.codFuncionalidad
                       WHERE rf.codRol = ? AND rf.habilitado = 1 AND f.habilitado = 1',
                      [Auth::user()->tipo_rol]
                  );
                  $funcionalidades = array_column($funcionalidades, 'nombre');
              } catch (\Exception $e) {
                  $funcionalidades = [];
              }
              View::share('funcionalidades', $funcionalidades);
              session(['funcionalidades' => $funcionalidades]);
          } else {
              View::share('ocultarNotificacionesDj', false);
              View::share('mostrarPopupVacaciones', false);
          }

          return $next($request);
      }

      /**
       * Los usuarios autorizados ven el módulo aunque su rol no tenga el
       * submenú asignado en la base de datos. No se modifica ningún otro permiso.
       */
      private function inyectarMenuVacaciones(array $permisos, array $configMenu): array
      {
          if (empty($configMenu)) {
              return $permisos;
          }

          $modulo = (string) ($configMenu['modulo'] ?? 'rrhh');
          $submenuConfig = (array) ($configMenu['submenu'] ?? []);
          $vista = (string) ($submenuConfig['vista'] ?? 'Solicitud');
          $menuEncontrado = false;

          foreach ($permisos as &$menu) {
              if (($menu['modulo'] ?? '') !== $modulo) {
                  continue;
              }

              $menuEncontrado = true;
              $menu['tiene_submenu'] = true;
              $submenus = $menu['submenus'] ?? [];

              $yaTieneSubmenu = false;
              foreach ($submenus as $submenu) {
                  if (($submenu['vista'] ?? '') === $vista) {
                      $yaTieneSubmenu = true;
                      break;
                  }
              }

              if (! $yaTieneSubmenu) {
                  $submenus[] = $this->armarSubmenuVacaciones($submenuConfig, $configMenu);
                  usort($submenus, function ($a, $b) {
                      return ((int) ($a['orden'] ?? 0)) <=> ((int) ($b['orden'] ?? 0));
                  });
                  $menu['submenus'] = $submenus;
              }
          }
          unset($menu);

          if (! $menuEncontrado) {
              $permisos[] = [
                  'id'            => $configMenu['codigo'] ?? 0,
                  'nombre'        => $configMenu['nombre'] ?? 'Vacaciones',
                  'modulo'        => $modulo,
                  'icono'         => $configMenu['icono'] ?? '',
                  'orden'         => $configMenu['orden'] ?? 0,
                  'tiene_submenu' => (bool) ($configMenu['tiene_submenu'] ?? true),
                  'grupo_modulo'  => (array) ($configMenu['grupo_modulo'] ?? []),
                  'submenus'      => [$this->armarSubmenuVacaciones($submenuConfig, $configMenu)],
              ];

              usort($permisos, function ($a, $b) {
                  return ((int) ($a['orden'] ?? 0)) <=> ((int) ($b['orden'] ?? 0));
              });
          }

          return array_values($permisos);
      }

      private function armarSubmenuVacaciones(array $submenuConfig, array $configMenu): array
      {
          return [
              'id'      => $submenuConfig['id'] ?? ($configMenu['codigo'] ?? 0),
              'id_menu' => $submenuConfig['id_menu'] ?? ($configMenu['codigo'] ?? 0),
              'nombre'  => $submenuConfig['nombre'] ?? 'Solicitud de Vacaciones',
              'vista'   => $submenuConfig['vista'] ?? 'Solicitud',
              'orden'   => $submenuConfig['orden'] ?? 1,
          ];
      }

      private function quitarMenuVacaciones(array $permisos, array $configMenu): array
      {
          $vista = (string) ($configMenu['submenu']['vista'] ?? 'Solicitud');
          $codigoMenu = (int) ($configMenu['codigo'] ?? 0);

          $permisos = array_map(function ($menu) use ($vista) {
              if (($menu['modulo'] ?? '') !== 'rrhh') {
                  return $menu;
              }

              $menu['submenus'] = array_values(array_filter(
                  $menu['submenus'] ?? [],
                  function ($submenu) use ($vista) {
                      return ($submenu['vista'] ?? '') !== $vista;
                  }
              ));

              return $menu;
          }, $permisos);

          return array_values(array_filter($permisos, function ($menu) use ($codigoMenu) {
              if (($menu['modulo'] ?? '') !== 'rrhh') {
                  return true;
              }

              if ($codigoMenu > 0 && (int) ($menu['id'] ?? 0) !== $codigoMenu) {
                  return true;
              }

              return ! empty($menu['submenus']);
          }));
      }
  }
