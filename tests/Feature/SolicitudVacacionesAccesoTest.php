<?php

namespace Tests\Feature;

use App\Http\Controllers\NotificacionController;
use App\Http\Controllers\RoutingController;
use App\Http\Middleware\CargarMenus;
use App\Models\User;
use App\Services\AccesoSolicitudVacaciones;
use Illuminate\Http\Request;
use Mockery;
use ReflectionMethod;
use Tests\TestCase;

class SolicitudVacacionesAccesoTest extends TestCase
{
    private function servicio(bool $autorizado, array $tiposEnlazados = []): AccesoSolicitudVacaciones
    {
        $servicio = Mockery::mock(AccesoSolicitudVacaciones::class);
        $servicio->shouldReceive('usuarioAutorizado')->andReturn($autorizado);
        $servicio->shouldReceive('tiposCargoEnlazadosDelUsuario')->andReturn($tiposEnlazados);
        $servicio->shouldReceive('codigoCargoDelUsuario')->andReturn(null);
        $this->app->instance(AccesoSolicitudVacaciones::class, $servicio);

        return $servicio;
    }

    public function test_usuario_no_autorizado_no_puede_abrir_el_modulo(): void
    {
        $this->actingAs(new User(['usuario' => 'SIN_CARGO', 'tipo_rol' => 17]));
        $this->servicio(false);

        $this->get('/rrhh/Solicitud')->assertForbidden();
        $this->get('/rrhh/Solicitud/personal')->assertForbidden();
        $this->get('/api/notificaciones/vacaciones-pendientes')->assertForbidden();
    }

    public function test_endpoint_de_popup_no_filtra_datos_para_no_autorizados(): void
    {
        $this->servicio(false);

        $respuesta = (new NotificacionController())->vacacionesPendientes();
        $data = $respuesta->getData(true);

        $this->assertTrue($data['success']);
        $this->assertSame(0, $data['total']);
        $this->assertSame([], $data['data']);
    }

    public function test_tipos_cargo_solo_muestra_lo_enlazado_para_el_cargo_del_usuario(): void
    {
        $servicio = $this->servicio(true, ['08', '10', '11']);
        $this->actingAs(new User(['usuario' => 'CSALAZAR', 'tipo_rol' => 17]));

        $respuesta = $this->get('/rrhh/Solicitud/tipos-cargo');
        $respuesta->assertOk();

        $data = $respuesta->json();
        $tipos = array_map(static function ($item) {
            return $item['CODI_TIPO_CARG'];
        }, $data);

        sort($tipos);
        $this->assertSame(['08', '10', '11'], $tipos);
    }

    public function test_personal_solo_muestra_los_tipos_enlazados_para_el_cargo_del_usuario(): void
    {
        $servicio = $this->servicio(true, ['08', '10', '11']);
        $this->actingAs(new User(['usuario' => 'CSALAZAR', 'tipo_rol' => 17]));

        $respuesta = $this->get('/rrhh/Solicitud/personal?empresa=T&sucursal=T&tipo_cargo=T');
        $respuesta->assertOk();

        $data = $respuesta->json();
        $areasPermitidas = ['COMERCIAL', 'LOGISTICA', 'RECURSOS HUMANOS'];
        foreach ($data as $item) {
            $this->assertContains($item['AREA'], $areasPermitidas);
        }
    }

    public function test_el_catchall_no_da_acceso_al_modulo_aunque_el_rol_sea_admin(): void
    {
        $this->actingAs(new User(['usuario' => 'ADMIN', 'tipo_rol' => 1]));
        $this->servicio(false);

        $metodo = new ReflectionMethod(RoutingController::class, 'tienePermiso');
        $metodo->setAccessible(true);
        $controller = new RoutingController();

        $this->assertFalse($metodo->invoke($controller, 'rrhh.Solicitud'));
        $this->assertTrue($metodo->invoke($controller, 'file_control.folios'));
    }

    public function test_usuario_autorizado_ve_el_menu_aunque_su_rol_no_lo_tenga(): void
    {
        $this->actingAs(new User(['usuario' => 'CSALAZAR', 'tipo_rol' => 17]));
        $this->servicio(true);

        app(CargarMenus::class)->handle(Request::create('/'), function () {
            return response('ok');
        });

        $permisos = view()->shared('permisos');
        $vistas = [];
        foreach ($permisos as $menu) {
            foreach ($menu['submenus'] ?? [] as $submenu) {
                $vistas[] = $submenu['vista'] ?? null;
            }
        }

        $this->assertContains('Solicitud', $vistas);
        $this->assertTrue(view()->shared('mostrarPopupVacaciones'));
    }

    public function test_usuario_no_autorizado_no_ve_el_menu_ni_el_popup(): void
    {
        $this->actingAs(new User(['usuario' => 'RRHH', 'tipo_rol' => 11]));
        $this->servicio(false);

        app(CargarMenus::class)->handle(Request::create('/'), function () {
            return response('ok');
        });

        $permisos = view()->shared('permisos');
        foreach ($permisos as $menu) {
            foreach ($menu['submenus'] ?? [] as $submenu) {
                $this->assertNotSame('Solicitud', $submenu['vista'] ?? null);
            }
        }

        $this->assertFalse(view()->shared('mostrarPopupVacaciones'));
    }

    public function test_listado_abre_el_detalle_con_doble_clic_y_sin_link(): void
    {
        $this->actingAs(new User(['usuario' => 'CSALAZAR', 'tipo_rol' => 17]));
        $this->servicio(true);

        $this->get('/rrhh/Solicitud?buscar=1&empresa=T&sucursal=T&tipo_cargo=T&personal=T&mes=0&anio=0')
            ->assertOk()
            ->assertSee('ondblclick=', false)
            ->assertSee('Doble clic para ver el detalle de vacaciones', false)
            ->assertSee('id="filtroTipoCargo"', false)
            ->assertSee('id="filtroPersonal"', false)
            ->assertSee('lg:col-span-3', false)
            ->assertDontSee('text-blue-600 hover:underline', false);
    }

    public function test_popup_no_marca_visto_al_renderizar_y_usa_token_de_login(): void
    {
        $token = 'token-de-login-de-prueba';
        session(['popup_vacaciones_login_token' => $token]);

        $html = view('layouts.shared.partials.solicitudes_vacaciones_popup', [
            'mostrarPopupVacaciones' => true,
        ])->render();

        $this->assertStringContainsString($token, $html);
        $this->assertStringNotContainsString('autoshow', $html);
        $this->assertNull(session('popup_vacaciones_ya_mostrados'));
    }
}
