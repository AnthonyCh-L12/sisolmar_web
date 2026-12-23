<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CursoNew;
use App\Models\PlanCapacitacionPdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * Controlador de la vista "Planes de Capacitación" respaldado por sw_cursos_new.
 *
 * Replica los contratos JSON de CapacitacionController (obtenerTiposDeCurso,
 * obtenerCursosPorPlan, obtenerPlanPCE y obtenerPlanPCA) para que el frontend
 * siga funcionando sin cambios de estructura. La versión antigua (sw_cursos)
 * se mantiene intacta.
 */
class PlanesCapacitacionNewController extends Controller
{
    /**
     * Tipos/planes disponibles para el modal de consultas.
     * En sw_cursos_plan la columna `nombre` guarda la abreviatura (PCE/PCA)
     * y `descripcion` el nombre visible.
     */
    public function obtenerTiposDeCursoNew(): JsonResponse
    {
        try {
            $planes = DB::table('sw_cursos_plan')
                ->select('codigo', 'nombre', 'descripcion')
                ->where('habilitado', 1)
                ->orderBy('codigo')
                ->get()
                ->map(function ($plan) {
                    return [
                        'Codigo' => $plan->codigo,
                        'Nombre' => $plan->descripcion ?? $plan->nombre ?? 'Sin nombre',
                        'Abreviatura' => $plan->nombre,
                    ];
                })
                ->values();

            return response()->json([
                'success' => true,
                'Total' => $planes->count(),
                'Tipos' => $planes,
            ]);
        } catch (\Exception $e) {
            Log::error('Error en obtenerTiposDeCursoNew', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener los tipos de cursos.',
            ], 500);
        }
    }

    /**
     * Cursos de un plan (PCE/PCA) para la tabla de consultas rápidas.
     */
    public function obtenerCursosPorPlanNew(Request $request): JsonResponse
    {
        try {
            $tipoCurso = $request->tipo_curso;

            $sistemas = $this->mapaSistemas();
            $areas = $this->mapaAreas();
            $dirigidos = $this->mapaDirigidos();
            $clientes = $this->mapaClientes();

            $plan = DB::table('sw_cursos_plan')
                ->where('codigo', $tipoCurso)
                ->first();

            $cursos = CursoNew::where('SW_CURS_PLAN_CAPAC_COD', $tipoCurso)
                ->where('habilitado', 1)
                ->get();

            $programaciones = $this->programacionesPorCurso(
                $cursos->pluck('CODIGO')->all(),
                null,
                'VIGENTE'
            );

            $cursos = $cursos
                ->map(function ($curso) use ($sistemas, $areas, $dirigidos, $clientes, $programaciones) {
                    $cliente = $clientes[(string) $curso->SW_CURS_CLIENTE_COD] ?? null;
                    $sistema = $sistemas[(string) $curso->SW_CURS_SIST_GESTION_COD] ?? null;
                    $area = $areas[(string) $curso->SW_CURS_AREA_COD] ?? null;
                    $dirigido = $dirigidos[(string) $curso->SW_CURS_DIRIGIDO_COD] ?? null;

                    $progVigente = $programaciones[$curso->CODIGO][0] ?? null;

                    return [
                        'Codigo' => $curso->SW_CURS_COD,
                        'Nombre' => mb_strtoupper((string) $curso->SW_CURS_NOMBRE),
                        'Cliente' => mb_strtoupper($cliente ?? 'Sin cliente'),
                        'Area' => mb_strtoupper($area ?? 'Sin área'),
                        'Sistema' => mb_strtoupper($sistema ?? 'Sin sistema'),
                        'Dirigido' => mb_strtoupper($dirigido ?? 'Otros'),
                        'Fecha_Inicio' => $progVigente ? Carbon::parse($progVigente->fecha_inicio)->format('d/m/Y') : null,
                        'Fecha_Cierre' => $progVigente ? Carbon::parse($progVigente->fecha_final)->format('d/m/Y') : null,
                        'Fecha_Creacion' => $curso->fecha_creacion
                            ? Carbon::parse($curso->fecha_creacion)->format('d/m/Y H:i:s')
                            : null,
                        'Vigente' => (bool) $progVigente,
                    ];
                })
                ->values();

            $tipoCursoDesc = $plan
                ? ($plan->descripcion ?? $plan->nombre ?? $tipoCurso)
                : $tipoCurso;

            return response()->json([
                'success' => true,
                'Tipo' => $tipoCursoDesc,
                'Total' => $cursos->count(),
                'Cursos' => $cursos,
            ]);
        } catch (\Exception $e) {
            Log::error('Error en obtenerCursosPorPlanNew', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener los cursos por plan.',
            ], 500);
        }
    }

    /**
     * Plan de Capacitación Estándar (PCE) agrupado por sistema de gestión.
     */
    public function obtenerPlanPCENew(): JsonResponse
    {
        try {
            $anio = now()->format('Y');

            $sistemas = DB::table('sw_capacitacion_areas')
                ->where('habilitado', 1)
                ->pluck('descripcion', 'codigo')
                ->mapWithKeys(fn ($v, $k) => [(string) $k => $v]);

            $dirigidos = $this->mapaDirigidos();
            $areasResp = $this->mapaAreas();

            $cursos = CursoNew::where('habilitado', 1)
                ->where('SW_CURS_PLAN_CAPAC_COD', 5)
                ->whereNotNull('SW_CURS_SIST_GESTION_COD')
                // Solo cursos creados en el año actual (por fecha_creacion).
                ->whereYear('fecha_creacion', $anio)
                ->get();

            $programaciones = $this->programacionesPorCurso(
                $cursos->pluck('CODIGO')->all(),
                $anio
            );

            $sistemasData = [];

            foreach ($sistemas as $sistemaId => $sistemaNombre) {
                $cursosData = [];

                foreach ($cursos->where('SW_CURS_SIST_GESTION_COD', $sistemaId) as $curso) {
                    $programacionesData = $this->formatearProgramaciones(
                        $programaciones[$curso->CODIGO] ?? []
                    );

                    if (empty($programacionesData)) {
                        continue;
                    }

                    $cursosData[] = [
                        'Nombre' => mb_strtoupper((string) $curso->SW_CURS_NOMBRE),
                        'Dirigido_a' => $this->textoDirigido($curso->SW_CURS_DIRIGIDO_COD, $dirigidos),
                        'Area_Resp' => mb_strtoupper($areasResp[(string) $curso->SW_CURS_AREA_COD] ?? ''),
                        'Tiempo_Horas' => '1',
                        'Programaciones' => $programacionesData,
                    ];
                }

                if (empty($cursosData)) {
                    continue;
                }

                $sistemasData[] = [
                    'Nombre' => mb_strtoupper((string) $sistemaNombre),
                    'Cursos' => $cursosData,
                ];
            }

            return response()->json([
                'success' => true,
                'Anio' => $anio,
                'Sistemas' => $sistemasData,
            ]);
        } catch (\Exception $e) {
            Log::error('Error en obtenerPlanPCENew', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener el plan PCE.',
            ], 500);
        }
    }

    /**
     * Plan de Capacitación Aliado (PCA) de un cliente (código legacy).
     */
    public function obtenerPlanPCANew(int $codCliente): JsonResponse
    {
        try {
            $anio = now()->format('Y');

            $cliente = DB::table('sw_clientes')
                ->where('cod_legacy', $codCliente)
                ->first();

            if (!$cliente) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cliente no encontrado.',
                ], 404);
            }

            $dirigidos = $this->mapaDirigidos();
            $areasResp = $this->mapaAreas();

            $cursos = CursoNew::where('habilitado', 1)
                ->where('SW_CURS_PLAN_CAPAC_COD', 6)
                ->where('SW_CURS_CLIENTE_COD', (string) $codCliente)
                ->get();

            $programaciones = $this->programacionesPorCurso(
                $cursos->pluck('CODIGO')->all(),
                $anio
            );

            $cursosData = [];

            foreach ($cursos as $curso) {
                $programacionesData = $this->formatearProgramaciones(
                    $programaciones[$curso->CODIGO] ?? []
                );

                if (empty($programacionesData)) {
                    continue;
                }

                $cursosData[] = [
                    'Nombre' => mb_strtoupper((string) $curso->SW_CURS_NOMBRE),
                    'Dirigido_a' => $this->textoDirigido($curso->SW_CURS_DIRIGIDO_COD, $dirigidos),
                    'Area_Resp' => mb_strtoupper($areasResp[(string) $curso->SW_CURS_AREA_COD] ?? ''),
                    'Tiempo_Horas' => '20 MIN',
                    'Programaciones' => $programacionesData,
                ];
            }

            return response()->json([
                'success' => true,
                'Anio' => $anio,
                'Cliente' => mb_strtoupper((string) ($cliente->abreviatura ?? '')),
                'Cursos' => $cursosData,
            ]);
        } catch (\Exception $e) {
            Log::error('Error en obtenerPlanPCANew', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener el plan PCA.',
            ], 500);
        }
    }

    /**
     * Guarda una nueva versión del PDF de un plan (PCE o PCA por cliente).
     *
     * El archivo físico se escribe en la carpeta compartida configurada en el
     * disco `planes` y en SQL Server solo se registra la referencia.
     */
    public function subirPdfPlan(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'tipo' => 'required|string|in:PCE,PCA',
            'cod_cliente' => 'nullable|string|max:50',
            'archivo' => 'required|file|mimes:pdf|max:20480',
        ], [
            'tipo.required' => 'Debe indicar el tipo de plan.',
            'tipo.in' => 'El tipo de plan debe ser PCE o PCA.',
            'archivo.required' => 'Debe seleccionar un archivo PDF.',
            'archivo.mimes' => 'El archivo debe ser un PDF válido.',
            'archivo.max' => 'El PDF no debe superar los 20 MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $tipo = strtoupper((string) $request->input('tipo'));
        $codCliente = $tipo === 'PCA'
            ? trim((string) $request->input('cod_cliente'))
            : null;

        if ($tipo === 'PCA') {
            if ($codCliente === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'Debe seleccionar un cliente para el plan PCA.',
                ], 422);
            }

            $cliente = DB::connection('sqlsrv')
                ->table('sw_clientes')
                ->where('cod_legacy', $codCliente)
                ->first();

            if (!$cliente) {
                return response()->json([
                    'success' => false,
                    'message' => 'El cliente seleccionado no existe.',
                ], 422);
            }
        }

        $archivo = $request->file('archivo');
        $anio = (int) now()->format('Y');
        $carpeta = strtolower($tipo);
        $codigoArchivo = $tipo === 'PCA'
            ? (preg_replace('/[^0-9A-Za-z_-]/', '', $codCliente) ?: 'cliente')
            : (string) $anio;

        $nombreArchivo = sprintf(
            '%s_%s_%s_%s.pdf',
            $tipo,
            $codigoArchivo,
            now()->format('Ymd_His'),
            strtolower(Str::random(4))
        );
        $rutaRelativa = $carpeta . '/' . $nombreArchivo;
        $disk = Storage::disk('planes');

        try {
            if (!$disk->directoryExists($carpeta)) {
                $disk->makeDirectory($carpeta);
            }

            // putFileAs escribe por streaming: el PDF no se carga completo en memoria.
            $disk->putFileAs($carpeta, $archivo, $nombreArchivo);

            $nombreOriginal = trim(basename((string) $archivo->getClientOriginalName()));
            if ($nombreOriginal === '') {
                $nombreOriginal = $nombreArchivo;
            }

            $id = PlanCapacitacionPdf::registrarVersion([
                'tipo' => $tipo,
                'cod_cliente' => $codCliente,
                'anio' => $anio,
                'nombre_original' => mb_substr($nombreOriginal, 0, 255),
                'nombre_archivo' => $nombreArchivo,
                'ruta_relativa' => $rutaRelativa,
                'tamano' => $archivo->getSize(),
                'mime' => $archivo->getMimeType() ?: 'application/pdf',
                'subido_por' => Auth::user()?->usuario ?? session('usuario'),
            ]);
        } catch (\Throwable $e) {
            // Si falló el registro en BD, no dejamos un archivo huérfano en el share.
            try {
                if ($disk->exists($rutaRelativa)) {
                    $disk->delete($rutaRelativa);
                }
            } catch (\Throwable $cleanupError) {
                Log::warning('No se pudo limpiar el PDF huérfano de planes', [
                    'ruta' => $rutaRelativa,
                    'error' => $cleanupError->getMessage(),
                ]);
            }

            Log::error('Error al subir PDF de plan de capacitación', [
                'tipo' => $tipo,
                'cod_cliente' => $codCliente,
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo guardar el PDF. Verifique el acceso a la carpeta compartida.',
            ], 500);
        }

        $registro = PlanCapacitacionPdf::vigente($tipo, $codCliente);

        return response()->json([
            'success' => true,
            'message' => 'PDF actualizado correctamente.',
            'id' => $id,
            'info' => $registro ? $this->formatearInfoPdf($registro) : null,
        ]);
    }

    /**
     * Elimina el PDF vigente de un plan y su archivo en la carpeta compartida.
     *
     * Las versiones anteriores quedan como historial inactivo; si no existe
     * un PDF subido se mantiene el respaldo estático que corresponda.
     */
    public function eliminarPdfPlan(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'tipo' => 'required|string|in:PCE,PCA',
            'cod_cliente' => 'nullable|string|max:50',
        ], [
            'tipo.required' => 'Debe indicar el tipo de plan.',
            'tipo.in' => 'El tipo de plan debe ser PCE o PCA.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $tipo = strtoupper((string) $request->input('tipo'));
        $codCliente = $tipo === 'PCA'
            ? trim((string) $request->input('cod_cliente'))
            : null;

        if ($tipo === 'PCA' && $codCliente === '') {
            return response()->json([
                'success' => false,
                'message' => 'Debe indicar el cliente del plan PCA.',
            ], 422);
        }

        $registro = PlanCapacitacionPdf::vigente($tipo, $codCliente);

        if (!$registro) {
            return response()->json([
                'success' => false,
                'message' => 'No hay un PDF cargado para este plan.',
            ], 404);
        }

        try {
            $disk = Storage::disk('planes');

            if ($disk->exists($registro->ruta_relativa)) {
                $eliminado = $disk->delete($registro->ruta_relativa);

                if (!$eliminado) {
                    throw new \RuntimeException('No se pudo eliminar el archivo de la carpeta compartida.');
                }
            }

            DB::connection('sqlsrv')
                ->table('sw_capacitacion_planes_pdf')
                ->where('id', $registro->id)
                ->delete();
        } catch (\Throwable $e) {
            Log::error('Error al eliminar PDF de plan de capacitación', [
                'tipo' => $tipo,
                'cod_cliente' => $codCliente,
                'ruta' => $registro->ruta_relativa,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo eliminar el PDF. Verifique el acceso a la carpeta compartida.',
            ], 500);
        }

        $info = $this->infoFallbackPdf($tipo, $codCliente);
        $info['total_versiones'] = PlanCapacitacionPdf::contarVersiones($tipo, $codCliente);
        $info['historial'] = [];

        return response()->json([
            'success' => true,
            'message' => 'PDF eliminado correctamente.',
            'info' => $info,
        ]);
    }

    /**
     * Historial global de planes subidos: todas las versiones de PCE y PCA.
     */
    public function listarHistorialPdfPlan(Request $request): JsonResponse
    {
        try {
            $registros = PlanCapacitacionPdf::historialGlobal();

            $codigosPca = $registros
                ->where('tipo', 'PCA')
                ->pluck('cod_cliente')
                ->filter()
                ->unique()
                ->values()
                ->all();

            $clientes = [];

            if (!empty($codigosPca)) {
                $clientes = DB::connection('sqlsrv')
                    ->table('sw_clientes')
                    ->whereIn('cod_legacy', $codigosPca)
                    ->pluck('abreviatura', 'cod_legacy')
                    ->all();
            }

            $items = $registros->map(function ($registro) use ($clientes) {
                $tamano = (int) ($registro->tamano ?? 0);
                $esPca = $registro->tipo === 'PCA';

                return [
                    'id' => $registro->id,
                    'tipo' => $registro->tipo,
                    'cod_cliente' => $registro->cod_cliente,
                    'cliente' => $esPca
                        ? ($clientes[$registro->cod_cliente] ?? ('Cliente ' . $registro->cod_cliente))
                        : 'Plan general de la organización',
                    'nombre_archivo' => $registro->nombre_original ?: $registro->nombre_archivo,
                    'tamano' => $tamano,
                    'tamano_legible' => $this->formatearTamanoPdf($tamano),
                    'subido_por' => $registro->subido_por ?: 'Sistema',
                    'fecha_creacion' => $registro->fecha_creacion
                        ? Carbon::parse($registro->fecha_creacion)->format('d/m/Y H:i')
                        : null,
                    'habilitado' => (bool) $registro->habilitado,
                ];
            })->values()->all();

            return response()->json([
                'success' => true,
                'items' => $items,
                'total' => count($items),
                'vigentes' => count(array_filter($items, fn ($item) => $item['habilitado'])),
            ]);
        } catch (\Throwable $e) {
            Log::error('Error al obtener el historial de planes subidos', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo obtener el historial de planes.',
            ], 500);
        }
    }

    /**
     * Estado del PDF vigente para la interfaz (metadatos, no el archivo).
     */
    public function obtenerInfoPdfPlan(Request $request): JsonResponse
    {
        try {
            $tipo = strtoupper((string) $request->query('tipo', 'PCE'));
            if (!in_array($tipo, ['PCE', 'PCA'], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'El tipo de plan debe ser PCE o PCA.',
                ], 422);
            }

            $codCliente = $tipo === 'PCA'
                ? trim((string) $request->query('cod_cliente', ''))
                : null;

            if ($tipo === 'PCA' && $codCliente === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'Debe indicar el cliente para consultar el plan PCA.',
                ], 422);
            }

            $registro = PlanCapacitacionPdf::vigente($tipo, $codCliente);
            $info = $registro
                ? $this->formatearInfoPdf($registro)
                : $this->infoFallbackPdf($tipo, $codCliente);

            $info['total_versiones'] = PlanCapacitacionPdf::contarVersiones($tipo, $codCliente);
            $info['historial'] = PlanCapacitacionPdf::historial($tipo, $codCliente, 5)
                ->map(fn ($version) => [
                    'id' => $version->id,
                    'nombre_archivo' => $version->nombre_original,
                    'fecha_creacion' => $version->fecha_creacion
                        ? Carbon::parse($version->fecha_creacion)->format('d/m/Y H:i')
                        : null,
                    'subido_por' => $version->subido_por ?: 'Sistema',
                    'habilitado' => (bool) $version->habilitado,
                ])
                ->values()
                ->all();

            return response()->json(array_merge(['success' => true], $info));
        } catch (\Throwable $e) {
            Log::error('Error al obtener información del PDF de plan', [
                'error' => $e->getMessage(),
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo obtener la información del PDF.',
            ], 500);
        }
    }

    /**
     * Entrega el PDF vigente de PCE o de los clientes PCA con archivo estático.
     *
     * Primero busca una versión subida a la carpeta compartida. Si no existe,
     * conserva los PDFs oficiales anteriores como respaldo.
     */
    public function obtenerPdfPlan(string $tipo)
    {
        $tipoKey = strtolower(trim($tipo));

        $mapa = [
            'pce' => ['PCE', null],
            'pce-oficial-2026' => ['PCE', null],
            'pca-cosco' => ['PCA', '10535'],
            'pca-mll2' => ['PCA', '36628'],
        ];

        abort_unless(isset($mapa[$tipoKey]), 404);

        [$plan, $codCliente] = $mapa[$tipoKey];

        return $this->responderPdfPlan($plan, $codCliente);
    }

    /**
     * Entrega una versión específica del historial (por id de registro).
     */
    public function obtenerPdfPlanVersion(int $id)
    {
        $registro = DB::connection('sqlsrv')
            ->table('sw_capacitacion_planes_pdf')
            ->where('id', $id)
            ->first();

        abort_unless($registro, 404, 'La versión solicitada no existe.');

        $disk = Storage::disk('planes');

        abort_unless(
            $disk->exists($registro->ruta_relativa),
            404,
            'El archivo de esta versión no está disponible.'
        );

        return $this->responderPdfSubido($registro, $disk);
    }

    /**
     * Entrega el PDF vigente de un cliente PCA cualquiera.
     */
    public function obtenerPdfPlanPca(string $codCliente)
    {
        return $this->responderPdfPlan('PCA', trim($codCliente));
    }

    /**
     * @return \Symfony\Component\HttpFoundation\StreamedResponse|\Symfony\Component\HttpFoundation\BinaryFileResponse
     */
    private function responderPdfPlan(string $tipo, ?string $codCliente)
    {
        $registro = PlanCapacitacionPdf::vigente($tipo, $codCliente);

        if ($registro) {
            $disk = Storage::disk('planes');

            if ($disk->exists($registro->ruta_relativa)) {
                return $this->responderPdfSubido($registro, $disk);
            }

            Log::warning('PDF de plan registrado pero ausente en la carpeta compartida', [
                'tipo' => $tipo,
                'cod_cliente' => $codCliente,
                'ruta' => $registro->ruta_relativa,
            ]);
        }

        $archivoEstatico = $this->archivoEstaticoPdf($tipo, $codCliente);

        if ($archivoEstatico !== null) {
            $ruta = public_path('pdfs/' . $archivoEstatico);

            if (is_file($ruta)) {
                return response()->file($ruta, [
                    'Content-Type' => 'application/pdf',
                    'Content-Disposition' => 'inline; filename="' . $archivoEstatico . '"',
                    'X-Content-Type-Options' => 'nosniff',
                    'Cache-Control' => 'private, no-store, max-age=0',
                ]);
            }
        }

        abort(404, 'No hay un PDF disponible para este plan.');
    }

    private function responderPdfSubido(object $registro, $disk)
    {
        $stream = $disk->readStream($registro->ruta_relativa);

        abort_unless(is_resource($stream), 404, 'El archivo PDF no se encuentra disponible.');

        $nombre = $this->nombrePdfSeguro(
            $registro->nombre_original ?: $registro->nombre_archivo
        );

        return response()->stream(function () use ($stream) {
            fpassthru($stream);

            if (is_resource($stream)) {
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $nombre . '"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    private function archivoEstaticoPdf(string $tipo, ?string $codCliente): ?string
    {
        if ($tipo === 'PCE') {
            return 'PCE OFICIAL 2026.pdf';
        }

        if ($tipo === 'PCA') {
            return match ((string) $codCliente) {
                '10535' => 'PCA_COSCO.pdf',
                '36628' => 'PCA_MLL2.pdf',
                default => null,
            };
        }

        return null;
    }

    private function formatearInfoPdf(object $registro): array
    {
        $tamano = (int) ($registro->tamano ?? 0);

        return [
            'id' => $registro->id,
            'existe' => true,
            'origen' => 'subido',
            'nombre_archivo' => $registro->nombre_original ?: $registro->nombre_archivo,
            'nombre_fisico' => $registro->nombre_archivo,
            'fecha_creacion' => $registro->fecha_creacion
                ? Carbon::parse($registro->fecha_creacion)->format('d/m/Y H:i')
                : null,
            'subido_por' => $registro->subido_por ?: 'Sistema',
            'tamano' => $tamano,
            'tamano_legible' => $this->formatearTamanoPdf($tamano),
            'mensaje' => null,
        ];
    }

    private function infoFallbackPdf(string $tipo, ?string $codCliente): array
    {
        if ($tipo === 'PCE') {
            return [
                'existe' => true,
                'origen' => 'estatico',
                'nombre_archivo' => 'PCE OFICIAL 2026.pdf',
                'nombre_fisico' => null,
                'fecha_creacion' => null,
                'subido_por' => null,
                'tamano' => null,
                'tamano_legible' => null,
                'mensaje' => 'Aún no se ha subido un PDF personalizado. Se muestra el PDF oficial.',
            ];
        }

        $estatico = $this->archivoEstaticoPdf('PCA', $codCliente);

        if ($estatico !== null) {
            return [
                'existe' => true,
                'origen' => 'estatico',
                'nombre_archivo' => $estatico,
                'nombre_fisico' => null,
                'fecha_creacion' => null,
                'subido_por' => null,
                'tamano' => null,
                'tamano_legible' => null,
                'mensaje' => 'Aún no se ha subido un PDF personalizado. Se muestra el PDF oficial.',
            ];
        }

        return [
            'existe' => false,
            'origen' => 'no_cargado',
            'nombre_archivo' => null,
            'nombre_fisico' => null,
            'fecha_creacion' => null,
            'subido_por' => null,
            'tamano' => null,
            'tamano_legible' => null,
            'mensaje' => 'Aún no hay un PDF cargado para este plan.',
        ];
    }

    private function formatearTamanoPdf(int $bytes): string
    {
        if ($bytes <= 0) {
            return '0 KB';
        }

        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2, ',', '.') . ' MB';
        }

        return number_format($bytes / 1024, 0, ',', '.') . ' KB';
    }

    private function nombrePdfSeguro(?string $nombre): string
    {
        $nombre = basename((string) $nombre);
        $nombre = preg_replace('/[\r\n"]+/', '', $nombre) ?? '';
        $nombre = Str::ascii($nombre);
        $nombre = preg_replace('/[^A-Za-z0-9\s._-]/', '_', $nombre) ?? '';
        $nombre = trim($nombre);

        if ($nombre === '' || !str_ends_with(strtolower($nombre), '.pdf')) {
            return 'plan_capacitacion.pdf';
        }

        return $nombre;
    }

    /**
     * Programaciones habilitadas (opcionalmente de un año) agrupadas por curso.
     *
     * @param  array<int, int|string>  $codigosCurso
     * @return array<int|string, array<int, object>>
     */
    private function programacionesPorCurso(array $codigosCurso, ?string $anio = null, ?string $estado = null): array
    {
        if (empty($codigosCurso)) {
            return [];
        }

        $query = DB::table('sw_cursos_programacion')
            ->whereIn('cod_curso', $codigosCurso)
            ->where('habilitado', 1);

        if ($anio !== null) {
            $query->whereYear('fecha_inicio', $anio);
        }

        if ($estado !== null) {
            $query->where('estado_periodo', $estado);
        }

        return $query->orderBy('fecha_inicio')
            ->get()
            ->groupBy('cod_curso')
            ->map(fn ($grupo) => $grupo->values()->all())
            ->all();
    }

    /**
     * @param  array<int, object>  $programaciones
     * @return array<int, array<string, mixed>>
     */
    private function formatearProgramaciones(array $programaciones): array
    {
        $data = [];

        foreach ($programaciones as $prog) {
            if (empty($prog->fecha_inicio)) {
                continue;
            }

            $fechaInicio = Carbon::parse($prog->fecha_inicio);
            $mes = strtoupper($fechaInicio->translatedFormat('F'));

            if ($mes === 'SEPTIEMBRE') {
                $mes = 'SETIEMBRE';
            }

            $data[] = [
                'Mes' => $mes,
                'Bloque' => $fechaInicio->day <= 15 ? 1 : 2,
                'Ejecutado' => $fechaInicio->isPast(),
                'Programado' => $fechaInicio->isFuture(),
            ];
        }

        return $data;
    }

    /**
     * @param  array<string, string>  $dirigidos
     */
    private function textoDirigido($codigo, array $dirigidos): string
    {
        if ((string) $codigo === '0') {
            return 'OTROS';
        }

        return mb_strtoupper($dirigidos[(string) $codigo] ?? (string) $codigo);
    }

    /**
     * @return array<string, string>
     */
    private function mapaSistemas(): array
    {
        $sistemas = DB::table('sw_capacitacion_areas')
            ->where('habilitado', 1)
            ->get(['codigo', 'abreviatura']);

        $mapa = [];
        foreach ($sistemas as $sistema) {
            if ($sistema->abreviatura !== null) {
                $mapa[(string) $sistema->codigo] = $sistema->abreviatura;
            }
        }

        // Respaldo: catálogo nuevo de sistemas de gestión.
        $nuevos = DB::table('sw_cursos_sistema')
            ->where('habilitado', 1)
            ->get(['codigo', 'nombre']);

        foreach ($nuevos as $sistema) {
            $llave = (string) $sistema->codigo;
            if (!isset($mapa[$llave]) && $sistema->nombre !== null) {
                $mapa[$llave] = $sistema->nombre;
            }
        }

        return $mapa;
    }

    /**
     * @return array<string, string>
     */
    private function mapaAreas(): array
    {
        return DB::table('sw_cursos_area')
            ->where('habilitado', 1)
            ->get(['codigo', 'nombre'])
            ->mapWithKeys(fn ($area) => [(string) $area->codigo => $area->nombre])
            ->all();
    }

    /**
     * @return array<string, string>
     */
    private function mapaDirigidos(): array
    {
        return DB::table('sw_cursos_dirigido')
            ->where('habilitado', 1)
            ->get(['codigo', 'nombre'])
            ->mapWithKeys(fn ($dirigido) => [(string) $dirigido->codigo => $dirigido->nombre])
            ->all();
    }

    /**
     * @return array<string, string>
     */
    private function mapaClientes(): array
    {
        return DB::table('sw_clientes')
            ->where('habilitado', 1)
            ->whereNotNull('cod_legacy')
            ->get(['cod_legacy', 'abreviatura'])
            ->mapWithKeys(fn ($cliente) => [(string) $cliente->cod_legacy => $cliente->abreviatura])
            ->all();
    }
}
