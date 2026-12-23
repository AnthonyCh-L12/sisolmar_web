<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class FileControl extends Model
{
    use HasFactory;

    public static function getPersonal()
    {
        $sucursal = 0;
        return DB::select('EXEC SW_LISTAR_PERSONAL_X_SUCURSAL ?', [$sucursal]);
    }

    public static function getPersonalLegajosPdf($codSucursal = '0', $vigencia = 'SI', $cliente = 'T', $cargo = 'T')
    {
        return DB::select('EXEC SW_LISTAR_PERSONAL_X_SUCURSAL_LEGAJO_PDF ?, ?, ?, ?, ?', [
            $codSucursal,
            '01',         // @empresa
            $vigencia,    // @vigencia
            $cliente,     // @cliente
            $cargo        // @cargo
        ]);
    }

    public static function getListaDJ()
    {
        return DB::select('EXEC [dbo].[SW_LISTAR_PERSONAL_DJ]');
    }

    public static function getDocsXPersona($codPersonal = '1', $usuario = '0')
    {
        $documentos = DB::select('EXEC dbo.folios_por_personal_jhordan ?, ?', [$codPersonal, $usuario]);

        $documentos = self::agregarDjXPersona($documentos, $codPersonal, $usuario);

        try {
            $documentos = self::agregarFotocontrolXPersona($documentos, $codPersonal);
        } catch (\Exception $e) {
            \Log::error('Error en agregarFotocontrolXPersona: ' . $e->getMessage());
        }

        return $documentos;
    }

    /**
     * El SP folios_por_personal_jhordan arma los documentos desde las tablas REDO_*
     * y nunca consulta sw_folios_detalles, por lo que la DJ (folio 25) no aparecía
     * en la carga de archivos. Se agrega aquí con la misma forma de campos del SP.
     */
    private static function agregarDjXPersona(array $documentos, $codPersonal, $usuario): array
    {
        foreach ($documentos as $documento) {
            if ((int) ($documento->codFolio ?? 0) === 25) {
                return $documentos;
            }
        }

        // Misma regla del SP: los usuarios de rol 8 solo ven folios con permiso.
        if ((string) $usuario !== '0') {
            $acceso = DB::selectOne(
                "SELECT TOP 1 u.codigo
                 FROM dbo.sw_usuarios AS u
                 LEFT JOIN dbo.sw_permisos_usuario_folio AS p
                    ON p.codUsuario = u.codigo
                   AND p.codFolio = 25
                   AND p.habilitado = 1
                 WHERE u.usuario = ?
                   AND (ISNULL(u.tipo_rol, 0) <> 8 OR p.codigo IS NOT NULL)",
                [$usuario]
            );

            if (! $acceso) {
                return $documentos;
            }
        }

        $folio = DB::table('sw_folios')
            ->where('codigo', 25)
            ->where('vigencia', 1)
            ->where('habilitado', 1)
            ->first([
                'nombre', 'obligatorio', 'vencimiento', 'tipo_fecha',
                'apto_carga', 'cantidad_hojas', 'ruta',
            ]);

        if (! $folio) {
            return $documentos;
        }

        $detalle = DB::table('sw_folios_detalles')
            ->where('codFolio', 25)
            ->whereRaw(
                "RIGHT('00000' + LTRIM(RTRIM(CONVERT(VARCHAR(20), codPersonal))), 5) = RIGHT('00000' + ?, 5)",
                [$codPersonal]
            )
            ->orderByDesc('fecha_emision')
            ->first(['fecha_emision', 'fecha_caducidad', 'ruta_archivo']);

        if (! $detalle) {
            return $documentos;
        }

        $tipoFecha = DB::table('sw_tipo_fechas')
            ->where('codigo', $folio->tipo_fecha)
            ->first(['descripcion', 'meses']);

        $personal = DB::selectOne(
            "SELECT TOP 1 LTRIM(RTRIM(COALESCE(NOMB_1, '') + ' ' + COALESCE(APEL_1, '') + ' ' + COALESCE(APEL_2, ''))) AS personal
             FROM si_solm.dbo.PERSONAL
             WHERE RTRIM(CODI_PERS) = RTRIM(?)",
            [$codPersonal]
        );

        $formatear = fn ($fecha) => $fecha ? date('d/m/Y', strtotime((string) $fecha)) : null;

        $documentos[] = (object) [
            'codFolio'            => 25,
            'documento'           => $folio->nombre,
            'tipo_folio'          => (int) $folio->obligatorio === 1 ? 'PRINCIPAL' : 'ADICIONAL',
            'vencimiento'         => 0, // la DJ no tiene fecha de caducidad
            'meses'               => $tipoFecha->meses ?? null,
            'apto_carga'          => $folio->apto_carga,
            'personal'            => $personal->personal ?? null,
            'codPersonal'         => $codPersonal,
            'fecha_emision'       => $formatear($detalle->fecha_emision),
            'fecha_caducidad'     => $formatear($detalle->fecha_caducidad),
            'ruta_archivo'        => $detalle->ruta_archivo,
            'periodo'             => $tipoFecha->descripcion ?? 'NO VENCE',
            'cantidad_hojas'      => $folio->cantidad_hojas,
            'ruta'                => $folio->ruta,
            'vigente'             => 1,
            'codRequisito'        => null,
            'vigenciaCertificado' => null,
            'ruta_redo'           => null,
        ];

        return $documentos;
    }

    // FOTOCON: se agrega el folio 7 (FOTOCONTROL) a los documentos del personal
    // Se enlista si la persona tiene fotocontrol revisando si_solm.dbo.FOTO_CONTROL (SELECT * ... WHERE CODI_PERS = persona)
    private static function agregarFotocontrolXPersona(array $documentos, string $codPersonal): array
    {
        foreach ($documentos as $documento) {
            if ((int) ($documento->codFolio ?? 0) === 7) {
                return $documentos;
            }
        }

        // 1) Buscar fotocontrol del personal en la tabla FOTO_CONTROL (base de datos si_solm)
        $fotoControl = self::buscarFotoControlXPersona($codPersonal);

        // 2) Registro propio del sistema en sw_folios_detalles (folio 7)
        $detalle = DB::table('sw_folios_detalles')
            ->where('codFolio', 7)
            ->whereRaw(
                "RIGHT('00000' + LTRIM(RTRIM(CONVERT(VARCHAR(20), codPersonal))), 5) = RIGHT('00000' + ?, 5)",
                [$codPersonal]
            )
            ->orderByDesc('fecha_emision')
            ->first(['fecha_emision', 'fecha_caducidad', 'ruta_archivo']);

        // Sin registro ni en FOTO_CONTROL ni en sw_folios_detalles: sin fotocontrol para esta persona
        if (! $fotoControl && ! $detalle) {
            return $documentos;
        }

        // 3) Datos del folio 7 en el maestro de folios
        $folio = DB::table('sw_folios')
            ->where('codigo', 7)
            ->where('vigencia', 1)
            ->where('habilitado', 1)
            ->first([
                'nombre', 'obligatorio', 'vencimiento', 'tipo_fecha',
                'apto_carga', 'cantidad_hojas', 'ruta',
            ]);

        $tipoFecha = $folio
            ? DB::table('sw_tipo_fechas')->where('codigo', $folio->tipo_fecha)->first(['descripcion', 'meses'])
            : null;

        $personal = DB::selectOne(
            "SELECT TOP 1 LTRIM(RTRIM(COALESCE(NOMB_1, '') + ' ' + COALESCE(APEL_1, '') + ' ' + COALESCE(APEL_2, ''))) AS personal
             FROM si_solm.dbo.PERSONAL
             WHERE RTRIM(CODI_PERS) = RTRIM(?)",
            [$codPersonal]
        );

        $formatear = fn ($fecha) => $fecha ? date('d/m/Y', strtotime((string) $fecha)) : null;

        // Fechas: se prefiere el registro propio (sw_folios_detalles); si no, datos de FOTO_CONTROL
        $fechaEmision = $detalle->fecha_emision ?? ($fotoControl->FOCO_FEC_EMISION ?? null);
        $fechaCaducidad = $detalle->fecha_caducidad ?? ($fotoControl->FOCO_FEC_CADUCA ?? null);
        $rutaArchivo = $detalle->ruta_archivo ?? null;

        $fotoControlVigente = $fotoControl
            && strtoupper(trim((string) ($fotoControl->FOCO_VIGENTE ?? ''))) === 'SI';

        $documentos[] = (object) [
            'codFolio'            => 7,
            'documento'           => $folio ? $folio->nombre : 'FOTOCONTROL',
            'tipo_folio'          => ($folio && (int) $folio->obligatorio === 1) ? 'PRINCIPAL' : 'ADICIONAL',
            'vencimiento'         => $folio ? $folio->vencimiento : 0,
            'meses'               => $tipoFecha ? $tipoFecha->meses : null,
            'apto_carga'          => $folio ? $folio->apto_carga : null,
            'personal'            => $personal ? ($personal->personal ?? null) : null,
            'codPersonal'         => $codPersonal,
            'fecha_emision'       => $formatear($fechaEmision),
            'fecha_caducidad'     => $formatear($fechaCaducidad),
            'ruta_archivo'        => $rutaArchivo,
            'periodo'             => $tipoFecha ? ($tipoFecha->descripcion ?? 'NO VENCE') : 'NO VENCE',
            'cantidad_hojas'      => $folio ? ($folio->cantidad_hojas ?? 1) : 1,
            'ruta'                => $folio ? $folio->ruta : null,
            'vigente'             => 1,
            'codRequisito'        => null,
            'vigenciaCertificado' => null,
            'ruta_redo'           => null,
            // Info de origen para carga de archivos
            'tiene_fotocontrol'   => true,
            'fuente_fotocontrol'  => $fotoControl ? 'FOTO_CONTROL' : ($detalle ? 'sw_folios_detalles' : null),
            'fotocontrol_vigente' => $fotoControl ? ($fotoControlVigente ? 1 : 0) : 1,
            'foto_control'        => $fotoControl,
        ];

        return $documentos;
    }

    /**
     * Busca el fotocontrol del personal en si_solm.dbo.FOTO_CONTROL.
     * SELECT * ... WHERE CODI_PERS = <persona>. CODI_PERS es char(5) con ceros a la izquierda;
     * se compara rellenando a 5 dígitos para tolerar códigos sin padding/espacios.
     */
    private static function buscarFotoControlXPersona(string $codPersonal): ?object
    {
        $filas = DB::select(
            "SELECT * FROM si_solm.dbo.FOTO_CONTROL
             WHERE RIGHT('00000' + LTRIM(RTRIM(CONVERT(VARCHAR(20), CODI_PERS))), 5) = RIGHT('00000' + LTRIM(RTRIM(CONVERT(VARCHAR(20), ?))), 5)",
            [$codPersonal]
        );

        if (empty($filas)) {
            return null;
        }

        // Preferir registros vigentes (FOCO_VIGENTE = 'SI') y luego la emisión más reciente
        usort($filas, function ($a, $b) {
            $va = strtoupper(trim((string) ($a->FOCO_VIGENTE ?? ''))) === 'SI' ? 1 : 0;
            $vb = strtoupper(trim((string) ($b->FOCO_VIGENTE ?? ''))) === 'SI' ? 1 : 0;
            if ($va !== $vb) {
                return $vb <=> $va;
            }
            $ea = strtotime((string) ($a->FOCO_FEC_EMISION ?? '')) ?: 0;
            $eb = strtotime((string) ($b->FOCO_FEC_EMISION ?? '')) ?: 0;
            if ($ea !== $eb) {
                return $eb <=> $ea;
            }
            return ((int) ($b->FOCO_CODIGO ?? 0)) <=> ((int) ($a->FOCO_CODIGO ?? 0));
        });

        return $filas[0];
    }

    public static function getClientes()
    {
        return DB::select('EXEC SW_LISTAR_CLIENTES');
    }

    

    public static function getClientesLegajos()
    {
        return DB::select('EXEC SW_LISTAR_CLIENTES_LEGAJOS');
    }

    public static function getCargosXCliente($cliente)
    {
        return DB::select('EXEC SW_LISTAR_CARGOS_X_CLIENTES_LEGAJOS ?', [$cliente]);
    }

    public static function getSucursales()
    {
        $usuario  = session('usuario');
        return DB::select('EXEC SW_LISTAR_SUCURSALES ?', [$usuario]);
    }

    public static function getCargos()
    {
        return DB::select('EXEC SW_LISTAR_CARGO_GESTION_DE_CARGOS');
    }

    public static function getLegajos($cliente, $cargo, $codPersonal)
    {
        return DB::select('EXEC SW_LISTAR_LEGAJOS_X_PERSONA ?, ?, ?', [$cliente, $cargo, $codPersonal]);
    }

    public static function getFolios()
    {
        return DB::select('EXEC SW_LISTAR_FOLIOS');
    }

    public static function getAllFolios()
    {
        return DB::select('EXEC SW_LISTAR_FOLIOS');
    }

    /*public static function saveCargo(Request $request){
        DB::table('sw_cargos')->insert([
            'descripcion' => $request->nombre,
            'creado_por' => 'SOPORTE_SW',
            'fecha_creacion' => now(),
        ]);

        return response()->json(['mensaje' => 'Producto agregado con éxito'], 201);
    }*/

    public static function saveSolicitud($codigo, $tiene, $cargo, $cliente, $creado_por){
        return DB::statement('EXEC SW_SAVE_SOLICITUD ?, ?, ?, ?, ?', [$codigo, $cliente, $cargo, $tiene, $creado_por]);
    }

    public static function getPeriodos()
    {
        return DB::select('EXEC SW_LISTAR_PERIODOS');
    }

    public static function getCoincidencias($cliente, $cargo)
    {
        return DB::select('EXEC SW_LISTAR_COINCIDENCIAS_LEGAJOS ?, ?', [$cliente, $cargo]);
    }
    public static function getFoliosClienteCargo($cliente, $cargo)
    {
        return DB::select('EXEC SW_LISTAR_LEGAJOS_X_CLIENTE_X_CARGO ?, ?', [$cliente, $cargo]);
    }

    //GUARDAR DATOS DE LOS FOLIOS
    public static function saveFolioPersonal($fecha_emision, $fecha_caducidad, $codFolio, $codPersonal/*, $filePath*/)
    {
        // Insertar directamente en la tabla 'folios' usando el Query Builder
        $inserted = DB::table('sw_folios_detalles')->insert([
            'fecha_emision' => $fecha_emision,
            'fecha_caducidad' => $fecha_caducidad,
            'codFolio' => $codFolio,
            'codPersonal' => $codPersonal,
            //'ruta_archivo' => $filePath
        ]);

        return $inserted;
    }

    // GUARDAR FOTOCONTROL (folio 7): fecha inscripcion editable, caducidad +1 ano automatica
    public static function saveFotocontrol(string $codPersonal, string $fechaEmision, ?string $rutaArchivo = null): bool
    {
        $fechaCaducidad = date('Y-m-d', strtotime($fechaEmision . ' +1 year'));

        $inserted = DB::table('sw_folios_detalles')->insert([
            'codFolio'        => 7,
            'codPersonal'     => $codPersonal,
            'fecha_emision'   => $fechaEmision,
            'fecha_caducidad' => $fechaCaducidad,
            'ruta_archivo'    => $rutaArchivo,
            'creado_por'      => null,
            'habilitado'      => 1,
            'migra'           => null,
            'fecha_creacion'  => DB::raw('GETDATE()'),
        ]);

        if (! $inserted) {
            return false;
        }

        // Fotocontrol: se lee desde la base de datos si_solm (tabla FOTO_CONTROL).
        // El registro se guarda en la tabla de folios correspondiente (sw_folios_detalles / folio 7).
        $fotoExistente = DB::selectOne("SELECT * FROM si_solm.dbo.FOTO_CONTROL WHERE CODI_PERS = ?", [$codPersonal]);

        return true;
    }

    // GUARDAR DJ DE PERSONA (codFolio=25, sin caducidad, solo PDF)
    public static function saveDjFolioPersonal($fecha_emision, $codPersonal, $ruta_archivo)
    {
        return DB::table('sw_folios_detalles')->insert([
            'codFolio'        => 25,
            'codPersonal'     => $codPersonal,
            'fecha_emision'   => date('Y-m-d', strtotime($fecha_emision)),
            'fecha_caducidad' => null,
            'ruta_archivo'    => $ruta_archivo,
            'creado_por'      => null,
            'habilitado'      => 1,
            'migra'           => null,
            'fecha_creacion'  => DB::raw('GETDATE()'),
        ]);
    }

    public static function saveDjFolioPersonalAux($fecha_emision, $codPersonal, $ruta_archivo, $usuario)
    {
        return DB::table('sw_folios_detalles')->insert([
            'codFolio'        => 25,
            'codPersonal'     => $codPersonal,
            'fecha_emision'   => date('Y-m-d', strtotime($fecha_emision)),
            'fecha_caducidad' => null,
            'ruta_archivo'    => $ruta_archivo,
            'creado_por'      => $usuario,
            'habilitado'      => 1,
            'migra'           => null,
            'fecha_creacion'  => DB::raw('GETDATE()'),
        ]);
    }
     public static function saveFolio($nombre, $tipo, $obligatorio, $vencimiento, $tipo_fecha, $plataforma, $responsable = null, $usuario = null, $cod_categoria = null, $solo_lectura = 0)
    {
        $inserted = DB::table('sw_folios')->insert([
            'nombre'          => $nombre,
            'tipo'            => $tipo,
            'obligatorio'     => $obligatorio,
            'vencimiento'     => $vencimiento,
            'tipo_fecha'      => $tipo_fecha,
            'plataforma'      => $plataforma,
            'codResponsable'  => $responsable,
            'cod_categoria'   => $cod_categoria,
            'fecha_creacion' => DB::raw('GETDATE()'),
            'solo_lectura' => $solo_lectura,
            'creado_por' => $usuario
        ]);

        return $inserted;
    }
     public static function updateFolio($codigo, $nombre, $tipo, $obligatorio, $vencimiento, $tipo_fecha, $plataforma, $responsable = null, $usuario = null, $cod_categoria = null, $solo_lectura = 0)
      {
          $updated = DB::table('sw_folios')
              ->where('codigo', $codigo)
              ->update([
                  'nombre'             => $nombre,
                  'tipo'               => $tipo,
                  'obligatorio'        => $obligatorio,
                  'vencimiento'        => $vencimiento,
                  'tipo_fecha'         => $tipo_fecha,
                  'plataforma'         => $plataforma,
                  'codResponsable'     => $responsable,
                  'cod_categoria'      => $cod_categoria,
                  'solo_lectura' => $solo_lectura,
                  'fecha_modificacion' => DB::raw('GETDATE()'),
                  'modificado_por' => $usuario
              ]);

          return $updated;
      }
    public static function disabledFolio($codigo)
    {
        $updated = DB::table('sw_folios')
            ->where('codigo', $codigo)
            ->update([
                'habilitado' => 0,
                'fecha_modificacion' => DB::raw('GETDATE()'),
            ]);

        if ($updated) {
            DB::table('sw_folio_encargado')
                ->where('cod_folio', $codigo)
                ->update(['habilitado' => 0]);
        }

        return $updated;
    }

    public static function activarFolio($codigo)
    {
        $updated = DB::table('sw_folios')
            ->where('codigo', $codigo)
            ->update([
                'habilitado' => 1,
                'fecha_modificacion' => DB::raw('GETDATE()'),
            ]);

        if ($updated) {
            DB::table('sw_folio_encargado')
                ->where('cod_folio', $codigo)
                ->update(['habilitado' => 1]);
        }

        return $updated;
    }


    public static function saveCargo($descripcion, $nombre, $abreviatura, $cod_servicio, $cod_subservicio, $cod_tipo, $cod_area, $usuario){
        $inserted = DB::table('sw_cargos')->insert([
            'descripcion' => $descripcion,
            'nombre' => $nombre,
            'abreviatura' => $abreviatura,
            'cod_servicio' => $cod_servicio,
            'cod_subservicio' => $cod_subservicio,
            'cod_tipo' => $cod_tipo,
            'cod_area' => $cod_area,
            'creado_por' => $usuario
        ]);
        return $inserted;
    }

     public static function existeNombreFolio($nombre, $excluir = null)
      {
          $query = DB::table('sw_folios')
              ->whereRaw('UPPER(nombre) = UPPER(?)', [$nombre])
              ->where('habilitado', 1);

          if ($excluir) {
              $query->where('codigo', '!=', $excluir);
          }

          return $query->exists();
      }

     public static function existeNombreCargo($nombre, $excluir = null)
      {
          $query = DB::table('sw_cargos')
              ->whereRaw('UPPER(nombre) = UPPER(?)', [$nombre])
              ->where('habilitado', 1);

          if ($excluir) {
              $query->where('codigo', '!=', $excluir);
          }

          return $query->exists();
      }

    // public static function validarLegajo($folio, $codCliente, $codCargo, $codLegajo){
    //     return DB::select('SELECT TOP 1 * FROM sw_legajos_detalles WHERE codFolio = ? AND codCliente = ? AND codCargo = ? AND habilitado = 1 AND codLegajo = ?', [$folio, $codCliente, $codCargo, $codLegajo]);
    // }

    public static function validarLegajo($folio, $codCliente, $codCargo, $codLegajo = null) {
        return DB::table('sw_legajos_detalles')
            ->where('codFolio', $folio)
            ->where('codCliente', $codCliente)
            ->where('codCargo', $codCargo)
            ->where('codLegajo', $codLegajo)
            //->where('habilitado', 1)
            ->first(); // Esto ya hace TOP 1 en SQL Server
    }


    public static function QuitarTodosLegajos($codLegajo, $usuario)
    {
        // 1. Obtener los codFolio de los registros que serán actualizados
        $folios = DB::table('sw_legajos_detalles')
            ->where('codLegajo', $codLegajo)
            ->where('habilitado', 1) // solo los habilitados, si aplica
            ->pluck('codFolio')
            ->toArray(); // opcional, para tener un array plano

        // 2. Si no hay folios, evitar actualizar
        if (empty($folios)) {
            return [];
        }

        // 3. Ejecutar la actualización
        DB::table('sw_legajos_detalles')
            ->where('codLegajo', $codLegajo)
            ->whereIn('codFolio', $folios)
            ->update([
                'habilitado' => 0,
                //'modificado_por' => $usuario,
                'fecha_modificacion' => DB::raw('GETDATE()')
            ]);

        // 4. Retornar los folios que fueron afectados
        return $folios;
    }

    // public static function saveLegajoMain($nombre){
    //     return DB::select('EXEC SW_INSERTAR_LEGAJO_MAIN ?', [$nombre]);
    // }

    public static function saveLegajoMain($nombre){
        if(empty(trim($nombre))) {
            throw new \InvalidArgumentException('El nombre no puede estar vacío.');
        }
        return DB::table('sw_legajos')->insertGetId([
            'descripcion' => $nombre,
            'habilitado' => 1,
            'creado_por' => session('usuario'),
            'fecha_creacion' => DB::raw('GETDATE()'),
        ]);
    }




    // public static function saveLegajo($folio, $codCliente, $codCargo, $codLegajo){
    //     return DB::select('EXEC SW_INSERTAR_LEGAJO_DETALLE ?, ?, ?, ?', [$codCliente, $codCargo, $codLegajo, $folio]);
    // }

    public static function saveLegajo($folio, $codCliente, $codCargo, $codLegajo, $usuario){
        return DB::table('sw_legajos_detalles')->insert([
            'codCliente' => $codCliente,
            'codCargo'   => $codCargo,
            'codLegajo'  => $codLegajo,
            'codFolio'   => $folio,
            'habilitado' => 1,
            'creado_por' => $usuario,
            'fecha_creacion' => DB::raw('GETDATE()')
        ]);
    }

    public static function updateLegajo($folio, $codCliente, $codCargo, $codLegajo, $usuario){
       return DB::table('sw_legajos_detalles')
        ->where('codCliente', $codCliente)
        ->where('codCargo', $codCargo)
        ->where('codLegajo', $codLegajo)
        ->where('codFolio', $folio)
        ->update([
            'habilitado' => 1,
            'modificado_por' => $usuario,
            'fecha_modificacion' => DB::raw('GETDATE()')
        ]);
    }

    public static function actualizarNotificacion($folio, $codCliente, $codCargo){
        return DB::table('sw_solicitud_cargo_comercial')
            ->where('codCliente', $codCliente)
            ->where('codCargo', $codCargo)
            ->where('codFolio', $folio)
            ->where('habilitado', 1)
            ->where('tipoSolicitar', 0)
            //->where('fecha_creacion', '>=', DB::raw('DATEADD(HOUR, -24, GETDATE())'))
            ->update([
                'listo' => 1,
                'fecha_modificacion' => DB::raw('GETDATE()')
            ]);
    }

    public static function actualizarNotificacionDes($folio, $codCliente, $codCargo){
        $existe = DB::table('sw_solicitud_cargo_comercial')
            ->where('codCliente', $codCliente)
            ->where('codCargo', $codCargo)
            ->where('codFolio', $folio)
            ->where('habilitado', 1)
            ->where('tipoSolicitar', 1)
            ->where('fecha_creacion', '>=', DB::raw('DATEADD(HOUR, -24, GETDATE())'))
            ->exists();

        if (!$existe) {
            return false;
        }

        return DB::table('sw_solicitud_cargo_comercial')
            ->where('codCliente', $codCliente)
            ->where('codCargo', $codCargo)
            ->where('codFolio', $folio)
            ->where('habilitado', 1)
            ->where('tipoSolicitar', 1)
            ->where('fecha_creacion', '>=', DB::raw('DATEADD(HOUR, -24, GETDATE())'))
            ->update([
                'listo' => 1,
                'fecha_modificacion' => DB::raw('GETDATE()')
            ]);
    }


    public static function listarNotificaciones(){
        return DB::select('EXEC SW_LISTAR_NOTIFICACIONES');
    }

    public static function getFoliosXLegajo($codCliente, $codCargo){
        return DB::select('EXEC SW_LISTAR_FOLIOS_X_LEGAJO ?, ?' , [$codCliente, $codCargo]);
    }

    public static function getAreas(){
        return DB::select('EXEC SW_LISTAR_AREAS ');
    }

    public static function getPosicion(){
        return DB::select('EXEC SW_LISTAR_POSICION ');
    }

    public static function getGrupo(){
        return DB::select('EXEC SW_LISTAR_GRUPO ');
    }

    public static function getGrupoId($codigo){
        return DB::select('EXEC SW_LISTAR_GRUPO_ID ? ', [$codigo]);
    }

    public static function insertarCargo($data){
        return DB::statement('EXEC SW_INSERTAR_CARGO ?, ?, ?, ?, ?, ?, ?, ?', $data);
    }

    public static function activarCargo($codigo, $data)
    {
        return DB::table('sw_cargos')
            ->where('codigo', $codigo)
            ->update(['habilitado' => $data]);
    }

    public static function updateCargo($codigo, $cod_tipo, $cod_area, $nombre, $descripcion, $abreviatura, $cod_servicio, $cod_subservicio, $usuario = null)
    {
        return DB::table('sw_cargos')
            ->where('codigo', $codigo)
            ->update([
                'cod_tipo'           => $cod_tipo,
                'cod_area'           => $cod_area,
                'nombre'             => $nombre,
                'descripcion'        => $descripcion,
                'abreviatura'        => $abreviatura,
                'cod_servicio'       => $cod_servicio,
                'cod_subservicio'    => $cod_subservicio,
                'modificado_por'     => $usuario,
                'fecha_modificacion' => DB::raw('GETDATE()'),
            ]);
    }

      public static function getCargosXCodigo($codigo){
      $cargo = DB::table('sw_cargos')
          ->where('codigo', $codigo)
          ->select(
              'codigo',
              'nombre',
              'descripcion',
              'abreviatura',
              'cod_tipo',
              'cod_area',
              'habilitado',
              DB::raw('cod_servicio    AS cod_posicion'),
              DB::raw('cod_subservicio AS cod_grupo')
          )
          ->first();

      return $cargo ? [$cargo] : [];
  }

    public static function getRutaFolio($codFolio){
        if ((int) $codFolio === 65) {
            return ['CERTIFICADOS/CURRICULUM_VITAE'];
        }

        if ((int) $codFolio === 81) {
            $rutaVacuna = DB::table('si_solm.dbo.SISO_PARAMETRO')
                ->where('PARA_LEGAJO', 'LEG90')
                ->where('PARA_VIGENCIA', 'S')
                ->value('PARA_VALOR');

            return $rutaVacuna ? [trim($rutaVacuna)] : [];
        }

        $resultados = DB::select('EXEC SW_RUTA_ARCHIVO_FOLIO ?', [$codFolio]);

        if (!$resultados || count($resultados) === 0) {
            return false;
        }

        $rutas = array_map(function ($item) {
            return $item->ruta;
        }, $resultados);

        return $rutas;
    }

    public static function getViewPerDocs($codPersonal, $codFolio){
        $resultado = DB::select('EXEC SW_DOCS_PER_VIEW ?, ?', [$codPersonal, $codFolio]);
        return $resultado;
    }



    //BUSQUEDA DE LEGAJOS
    public static function getPersonalLegajos(){
        return DB::select('EXEC SW_LISTAR_COINCIDENCIAS_LEGAJOS_GENERAL');
    }

    /* ====================== PARA EL GENERADOR DE PDF ======================= */
    public static function getFoliosInfoPersona($codPersona, $codFolio){
        return DB::select('EXEC SW_LISTAR_DATOS_FOLIO_X_PERSONA ?, ?', [$codPersona, $codFolio]);
    }

    public static function listarPermisos($codigo){
        return DB::statement('EXEC SW_LISTAR_PERMISOS ?', [$codigo]);
    }

    public static function getFoliosXLegajo_comercial($codCliente, $codCargo){
        return DB::select('EXEC SW_LISTAR_FOLIOS_COMERCIAL ?, ?' , [$codCargo, $codCliente]);
    }

    public static function getSucursalXPersona($codPersona){
        $resultado = DB::select('EXEC SW_SUCURSAL_X_PERSONA ?', [$codPersona]);
        return $resultado ? $resultado[0]->sucursal : null;
    }

    public static function getReporteFiltro($codigo){
        return DB::select('EXEC SW_SISOLMAR_REPORTES ?', [$codigo]);
    }

    public static function getPersonalXId($codigo) {
        return DB::table('sw_MIGRA_PERSONAL')
            ->where('CODI_PERS', $codigo)
            ->first();
    }

    public static function getGradosInstruccion()
    {
        return DB::table('sw_edu_grado_intruccion')
            ->where('habilitado', 1)
            ->get();
    }

    public static function getGradosInstruccionDJ()
    {
        return DB::select(
                "SELECT NIED_CODIGO AS id, NIED_ABREVIADO AS text 
                FROM si_solm.dbo.SUNAT_NIVEL_EDUCATIVO 
                ORDER BY NIED_DESCRIPCION"
            );
    }

    public static function getCarreras()
    {
        return DB::table('sw_edu_carrera')
            ->where('habilitado', 1)
            ->get();
    }

     public static function getCarrerasDJ()
    {
        return DB::select(
                "SELECT CARR_CODIGO AS id, CARR_DESCRIPCION AS text, IEDU_CODIGO 
                FROM si_solm.dbo.SUNAT_CARRERAS 
                ORDER BY CARR_DESCRIPCION"
            );
    }

    public static function getInstituciones()
    {
        return DB::table('sw_edu_institucion')
            ->where('habilitado', 1)
            ->get();
    }

       public static function getInstitucionesDJ()
    {
        return DB::select(
                "SELECT IEDU_CODIGO AS id, IEDU_DESCRIPCION AS text 
                FROM si_solm.dbo.SUNAT_IEDUCATIVA 
                ORDER BY IEDU_DESCRIPCION"
            );
    }

    public static function getBancosDJ()
    {
        return DB::select(
            "SELECT CODI_BANC AS id, DESC_BANC AS text
            FROM si_solm.dbo.BANCOS
            WHERE CODI_BANC NOT IN ('07', '08')
            ORDER BY CODI_BANC"
        );
    }
    public static function getRoles($test = 0)
    {
        return $test !== 1 ? DB::table('sw_roles')
            ->where('habilitado', 1)
            ->where('test', 0)
            ->get() : DB::table('sw_roles')
            ->where('habilitado', 1)
            ->get();
    }
    public static function getCargosOperativos()
    {
        return DB::select("
            SELECT 
                CODI_CARG AS codigo, 
                DESC_CARGO AS nombre 
            FROM si_solm.dbo.CARGOS WITH (NOLOCK) 
            WHERE DESC_CARGO IS NOT NULL
            ORDER BY DESC_CARGO
        ");
    }

    public static function getCargosDj()
    {
        return DB::select("
            SELECT 
                CODI_CARG AS codigo, 
                DESC_CARGO AS nombre,
                CARGO_TIPO AS tipo
            FROM si_solm.dbo.CARGOS WITH (NOLOCK)
            WHERE CARG_VIGENCIA = 'SI' AND DESC_CARGO IS NOT NULL
            ORDER BY DESC_CARGO
        ");
    }
    // NUEVA FUNCIÓN: Traer clientes directamente del ERP
    public static function getClientesOperativos()
    {
        return DB::select("
            SELECT 
                CODI_CLIE_PROV AS codigo, 
                ABREVIATURA AS abreviatura 
            FROM si_solm.dbo.CLIENTE_PROVEEDOR WITH (NOLOCK)
            WHERE ESTA_CLIE_PROV = '1' -- Solo activos (opcional)
            ORDER BY ABREVIATURA
        ");
    }
    
    // NUEVA FUNCIÓN: Traer clientes directamente del ERP (A prueba de balas)
    public static function getClientesERP()
    {
        return DB::select("
            SELECT DISTINCT 
                CODI_CLIE_PROV AS codigo, 
                ABREVIATURA AS abreviatura 
            FROM si_solm.dbo.CLIENTE_PROVEEDOR WITH (NOLOCK)
            ORDER BY ABREVIATURA
        ");
    }

    
}
//hola
