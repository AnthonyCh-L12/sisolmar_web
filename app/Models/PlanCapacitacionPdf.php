<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Metadatos de los PDFs de planes de capacitación (PCE y PCA).
 *
 * El archivo físico vive en la carpeta compartida configurada en el disco
 * `planes`; aquí solo se guarda la referencia y el historial de versiones.
 */
class PlanCapacitacionPdf
{
    private const TABLA = 'sw_capacitacion_planes_pdf';

    /**
     * Devuelve la versión vigente para un plan (y cliente, si es PCA).
     */
    public static function vigente(string $tipo, ?string $codCliente = null): ?object
    {
        return self::consultaVersiones($tipo, $codCliente)
            ->where('habilitado', 1)
            ->orderByDesc('fecha_creacion')
            ->orderByDesc('id')
            ->first();
    }

    /**
     * Historial de versiones, de la más reciente a la más antigua.
     */
    public static function historial(string $tipo, ?string $codCliente = null, int $limite = 10)
    {
        return self::consultaVersiones($tipo, $codCliente)
            ->orderByDesc('fecha_creacion')
            ->orderByDesc('id')
            ->limit($limite)
            ->get();
    }

    public static function contarVersiones(string $tipo, ?string $codCliente = null): int
    {
        return self::consultaVersiones($tipo, $codCliente)->count();
    }

    /**
     * Historial global de todos los planes subidos (PCE y PCA), sin importar
     * el cliente, de la versión más reciente a la más antigua.
     */
    public static function historialGlobal(int $limite = 200)
    {
        return DB::connection('sqlsrv')
            ->table(self::TABLA)
            ->orderByDesc('fecha_creacion')
            ->orderByDesc('id')
            ->limit($limite)
            ->get();
    }

    /**
     * Marca la versión anterior como histórica e inserta la nueva.
     */
    public static function registrarVersion(array $data): int
    {
        return DB::connection('sqlsrv')->transaction(function () use ($data) {
            self::consultaVersiones(
                $data['tipo'],
                $data['cod_cliente'] ?? null
            )
                ->where('habilitado', 1)
                ->update([
                    'habilitado' => 0,
                    'fecha_actualizacion' => now(),
                ]);

            return DB::connection('sqlsrv')
                ->table(self::TABLA)
                ->insertGetId([
                    'tipo' => $data['tipo'],
                    'cod_cliente' => $data['cod_cliente'] ?? null,
                    'anio' => $data['anio'] ?? null,
                    'nombre_original' => $data['nombre_original'],
                    'nombre_archivo' => $data['nombre_archivo'],
                    'ruta_relativa' => $data['ruta_relativa'],
                    'tamano' => $data['tamano'] ?? null,
                    'mime' => $data['mime'] ?? 'application/pdf',
                    'subido_por' => $data['subido_por'] ?? null,
                    'fecha_creacion' => now(),
                    'habilitado' => 1,
                ]);
        });
    }

    /**
     * Consulta base por tipo y cliente. Para PCE el cliente siempre es nulo.
     */
    private static function consultaVersiones(string $tipo, ?string $codCliente): Builder
    {
        $query = DB::connection('sqlsrv')
            ->table(self::TABLA)
            ->where('tipo', $tipo);

        if ($tipo === 'PCA') {
            $query->where('cod_cliente', (string) $codCliente);
        } else {
            $query->whereNull('cod_cliente');
        }

        return $query;
    }
}
