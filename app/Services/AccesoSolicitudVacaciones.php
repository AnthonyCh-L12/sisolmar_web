<?php

namespace App\Services;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AccesoSolicitudVacaciones
{
    private ?bool $autorizado = null;

    /**
     * El usuario solo tiene acceso si su cargo pertenece a alguno de los
     * TIPO_CARG configurados (por defecto, GERENCIA = 05).
     */
    public function usuarioAutorizado(): bool
    {
        if ($this->autorizado !== null) {
            return $this->autorizado;
        }

        $usuario = Auth::user();

        if (! $usuario) {
            return $this->autorizado = false;
        }

        $usuariosAutorizados = array_map(static function ($usuarioAutorizado) {
            return mb_strtoupper(trim((string) $usuarioAutorizado));
        }, (array) config('solicitud_vacaciones.usuarios_autorizados', []));

        if (in_array(mb_strtoupper(trim((string) $usuario->usuario)), $usuariosAutorizados, true)) {
            return $this->autorizado = true;
        }

        $tiposPermitidos = array_map(static function ($tipo) {
            return trim((string) $tipo);
        }, (array) config('solicitud_vacaciones.tipos_cargo_autorizados', []));

        $tipoCargo = $this->tipoCargoDelUsuario();

        if ($tipoCargo !== null && in_array($tipoCargo, $tiposPermitidos, true)) {
            return $this->autorizado = true;
        }

        // El cargo del usuario puede estar enlazado en CARGOS_ACCESO_TIPO
        if (!empty($this->tiposCargoEnlazadosDelUsuario())) {
            return $this->autorizado = true;
        }

        return $this->autorizado = false;
    }

    /**
     * Resuelve el TIPO_CARG del usuario autenticado.
     *
     * No todos los usuarios de sw_usuarios tienen nroDoc, por eso se busca
     * primero por DNI y, si no hay coincidencia, por nombre y apellido.
     */
    public function tipoCargoDelUsuario(): ?string
    {
        $fila = $this->filaPersonalDelUsuario();

        if ($fila === null) {
            return null;
        }

        return $this->tipoCargoDelCodigoCargo((string) $fila->CODI_CARG);
    }

    /**
     * Resuelve el CODI_CARG del usuario autenticado.
     */
    public function codigoCargoDelUsuario(): ?string
    {
        $fila = $this->filaPersonalDelUsuario();

        if ($fila === null) {
            return null;
        }

        return (string) $fila->CODI_CARG;
    }

    /**
     * Devuelve los CODI_TIPO_CARG enlazados en CARGOS_ACCESO_TIPO para el
     * cargo del usuario autenticado (vacío si el cargo no está enlazado).
     */
    public function tiposCargoEnlazadosDelUsuario(): array
    {
        $codiCarg = $this->codigoCargoDelUsuario();

        if ($codiCarg === null) {
            return [];
        }

        $filas = DB::select("
            SELECT DISTINCT CAT.CODI_TIPO_CARG
            FROM [si_solm].[dbo].[CARGOS_ACCESO_TIPO] CAT
            WHERE CAT.CODI_CARG = ? AND CAT.VIGENCIA = 'SI'
        ", [$codiCarg]);

        return array_column($filas, 'CODI_TIPO_CARG');
    }

    private function filaPersonalDelUsuario(): ?object
    {
        $usuario = Auth::user();

        if (! $usuario) {
            return null;
        }

        $dni = trim((string) ($usuario->nroDoc ?? ''));
        $nombre = mb_strtoupper(trim((string) ($usuario->nombre_1 ?? '')));
        $apellido = mb_strtoupper(trim((string) ($usuario->apellido_1 ?? '')));

        try {
            if ($dni !== '') {
                $fila = $this->consultarFilaPersonal(
                    'AND LTRIM(RTRIM(p.NRO_DOCU_IDEN)) COLLATE DATABASE_DEFAULT = LTRIM(RTRIM(?)) COLLATE DATABASE_DEFAULT',
                    [$dni]
                );

                if ($fila !== null) {
                    return $fila;
                }
            }

            if ($nombre !== '' && $apellido !== '') {
                return $this->consultarFilaPersonal(
                    "AND LTRIM(RTRIM(p.NOMB_1)) COLLATE DATABASE_DEFAULT = LTRIM(RTRIM(?)) COLLATE DATABASE_DEFAULT
                     AND LTRIM(RTRIM(p.APEL_1)) COLLATE DATABASE_DEFAULT = LTRIM(RTRIM(?)) COLLATE DATABASE_DEFAULT",
                    [$nombre, $apellido]
                );
            }
        } catch (\Exception $e) {
            Log::warning('No se pudo resolver el cargo del usuario para solicitudes de vacaciones.', [
                'usuario' => $usuario->usuario ?? null,
                'error' => $e->getMessage(),
            ]);
        }

        return null;
    }

    private function consultarFilaPersonal(string $condicion, array $bindings): ?object
    {
        $fila = DB::selectOne("
            SELECT TOP 1 p.CODI_CARG
            FROM si_solm.dbo.PERSONAL p WITH(NOLOCK)
            INNER JOIN si_solm.dbo.CARGOS c WITH(NOLOCK)
                ON c.CODI_CARG = p.CODI_CARG
            WHERE p.PERS_VIGENCIA = 'SI'
              AND c.CARG_VIGENCIA = 'SI'
              {$condicion}
        ", $bindings);

        return $fila ?: null;
    }

    private function tipoCargoDelCodigoCargo(string $codiCarg): ?string
    {
        $fila = DB::selectOne("
            SELECT TOP 1 LTRIM(RTRIM(c.TIPO_CARG)) AS tipo_carg
            FROM si_solm.dbo.CARGOS c WITH(NOLOCK)
            WHERE c.CODI_CARG = ? AND c.CARG_VIGENCIA = 'SI'
        ", [$codiCarg]);

        return $fila && $fila->tipo_carg !== null ? (string) $fila->tipo_carg : null;
    }
}
