<?php

namespace App\Services;

use App\Models\CursoNew;
use App\Models\CursoProgramacion;
use App\Models\Matricula;
use App\Models\Personal;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Operaciones de matrícula en Moodle compartidas por el job masivo y por la
 * matrícula individual síncrona (una petición por curso).
 */
class MoodleMatriculaService
{
    /**
     * Busca (o crea) el usuario de Moodle asociado al DNI del personal.
     */
    public function resolverUsuarioMoodle(Personal $personal, string $dni): int
    {
        $moodleUser = DB::connection('mysql_grupoihb')->table('mdl_user')
            ->where('username', $dni)
            ->orWhere('idnumber', $dni)
            ->first();

        if ($moodleUser) {
            return (int) $moodleUser->id;
        }

        $firstname = trim(($personal->NOMB_1 ?? '') . ' ' . ($personal->NOMB_2 ?? ''));
        $lastname  = trim(($personal->APEL_1 ?? '') . ' ' . ($personal->APEL_2 ?? ''));
        $email     = !empty(trim($personal->PERS_EMAIL ?? '')) && filter_var(trim($personal->PERS_EMAIL), FILTER_VALIDATE_EMAIL)
            ? trim($personal->PERS_EMAIL)
            : "{$dni}@sisolmar.com";

        $res = DB::connection('mysql_grupoihb')->select(
            "SELECT F_USER_crear(?, ?, ?, ?, ?, ?, ?, ?, ?, ?) AS user_id",
            [$dni, 'Gpo$olSEE_1@', $firstname, $lastname, $email, '', '', '', '', '']
        );

        return (int) ($res[0]->user_id ?? 0);
    }

    /**
     * Resuelve el curso de Moodle. codigo_moodle es el id real de mdl_course.
     * Buscarlo además por idnumber con comparación numérica provocaba colisiones
     * (id 148 vs idnumber '0148'), por eso los cursos antiguos sin codigo_moodle
     * se buscan por idnumber como texto exacto.
     */
    public function resolverCursoMoodle(object $curso): ?object
    {
        $conn = DB::connection('mysql_grupoihb');

        if (!empty($curso->codigo_moodle)) {
            return $conn->table('mdl_course')
                ->where('id', (int) $curso->codigo_moodle)
                ->first(['id', 'idnumber', 'category']);
        }

        $ref = trim((string) ($curso->codigo_curso ?? ''));

        if ($ref === '') {
            return null;
        }

        return $conn->table('mdl_course')
            ->whereRaw('CAST(idnumber AS CHAR) = ?', [$ref])
            ->first(['id', 'idnumber', 'category']);
    }

    /**
     * Garantiza que exista el contexto de curso (contextlevel 50) en Moodle.
     */
    public function garantizarContextoMoodle(object $courseMoodle): void
    {
        $conn = DB::connection('mysql_grupoihb');

        $context = $conn->table('mdl_context')
            ->where('contextlevel', 50)
            ->where('instanceid', $courseMoodle->id)
            ->first();

        if ($context) return;

        $categoryContext = $conn->table('mdl_context')
            ->where('contextlevel', 40)
            ->where('instanceid', $courseMoodle->category)
            ->first();

        $contextId = $conn->table('mdl_context')->insertGetId([
            'contextlevel' => 50,
            'instanceid'   => $courseMoodle->id,
            'path'         => '',
            'depth'        => 0,
            'locked'       => 0,
        ]);

        $path  = ($categoryContext ? $categoryContext->path : '/1') . '/' . $contextId;
        $depth = ($categoryContext ? $categoryContext->depth : 1) + 1;

        $conn->table('mdl_context')
            ->where('id', $contextId)
            ->update(['path' => $path, 'depth' => $depth]);

        Log::info("MoodleMatriculaService: contexto Moodle generado para curso ID: {$courseMoodle->id}");
    }

    /**
     * Enrola al usuario en el curso de Moodle con las fechas de la programación.
     */
    public function matricularEnMoodle(int $moodleUserId, object $curso, CursoProgramacion $prog): bool
    {
        $courseMoodle = $this->resolverCursoMoodle($curso);

        if (!$courseMoodle) {
            Log::error('MoodleMatriculaService: no se encontró el curso en Moodle, no se matriculó.', [
                'codigo_moodle'  => $curso->codigo_moodle ?? null,
                'codigo_curso'   => $curso->codigo_curso ?? null,
                'moodle_user_id' => $moodleUserId,
            ]);

            return false;
        }

        $moodleCourseIdNumber = trim((string) $courseMoodle->idnumber);

        if ($moodleCourseIdNumber === '') {
            Log::error('MoodleMatriculaService: el curso de Moodle no tiene idnumber, no se matriculó.', [
                'moodle_course_id' => $courseMoodle->id,
                'moodle_user_id'   => $moodleUserId,
            ]);

            return false;
        }

        $this->garantizarContextoMoodle($courseMoodle);

        $fInic = Carbon::parse($prog->fecha_inicio)->format('Y-m-d H:i:s');
        $fFin  = Carbon::parse($prog->fecha_final)->format('Y-m-d H:i:s');

        $res = DB::connection('mysql_grupoihb')->select(
            "SELECT F_Matricular_R(?, ?, ?, ?, ?) AS result",
            [$moodleUserId, $moodleCourseIdNumber, $fInic, $fFin, 5]
        );

        $resultado = (int) ($res[0]->result ?? 0);

        if ($resultado <= 0) {
            Log::error('MoodleMatriculaService: Moodle no confirmó la matrícula.', [
                'moodle_user_id'   => $moodleUserId,
                'moodle_course_id' => $courseMoodle->id,
                'idnumber'         => $moodleCourseIdNumber,
                'resultado'        => $resultado,
            ]);
        }

        return $resultado > 0;
    }

    /**
     * Verifica si ya existe una matrícula activa en Moodle para el curso.
     * Se usa para no duplicar enrolamientos y para confirmar casos en los que
     * F_Matricular_R devuelve 0 porque el usuario ya estaba inscrito.
     */
    public function estaMatriculadoEnMoodle(int $moodleUserId, int $moodleCourseId): bool
    {
        return DB::connection('mysql_grupoihb')
            ->table('mdl_user_enrolments as ue')
            ->join('mdl_enrol as e', 'e.id', '=', 'ue.enrolid')
            ->where('ue.userid', $moodleUserId)
            ->where('e.courseid', $moodleCourseId)
            ->where('ue.status', 0)
            ->where('e.status', 0)
            ->exists();
    }

    /**
     * Matrícula síncrona de una persona en un curso.
     *
     * Orden: se confirma/ejecuta la matrícula en Moodle y solo después se
     * escribe sw_matriculas. Así no queda registro local si Moodle falla.
     *
     * @return array{success: bool, estado: string, message: string, curso_id: int, cod_personal: string}
     */
    public function matricularPersonaEnCurso(
        string $codPersonal,
        int $cursoCodigo,
        ?int $usuarioId = null
    ): array {
        $codPersonal = str_pad(trim($codPersonal), 5, '0', STR_PAD_LEFT);

        $respuesta = function (bool $success, string $estado, string $message) use ($codPersonal, $cursoCodigo): array {
            return [
                'success'      => $success,
                'estado'       => $estado,
                'message'      => $message,
                'curso_id'     => $cursoCodigo,
                'cod_personal' => $codPersonal,
            ];
        };

        if ($codPersonal === '00000') {
            return $respuesta(false, 'personal_no_encontrado', 'Código de personal inválido.');
        }

        $curso = CursoNew::where('CODIGO', $cursoCodigo)->first();

        if (!$curso || (int) $curso->habilitado !== 1) {
            return $respuesta(false, 'curso_no_disponible', 'El curso no existe o no está habilitado.');
        }

        if ((int) $curso->SW_CURS_AV_COD <= 0) {
            return $respuesta(false, 'sin_aula_virtual', 'El curso no está vinculado al aula virtual.');
        }

        $prog = CursoProgramacion::query()
            ->delCurso((int) $curso->CODIGO)
            ->habilitados()
            ->vigentes()
            ->orderByDesc('codigo')
            ->first();

        if (!$prog) {
            return $respuesta(false, 'sin_programacion', 'El curso no tiene una programación vigente.');
        }

        $personal = Personal::where('CODI_PERS', $codPersonal)->first();

        if (!$personal) {
            return $respuesta(false, 'personal_no_encontrado', 'No se encontró el personal indicado.');
        }

        $dni = trim((string) ($personal->NRO_DOCU_IDEN ?? ''));

        if ($dni === '') {
            return $respuesta(false, 'sin_dni', 'El personal no tiene DNI registrado.');
        }

        $localExiste = Matricula::where('cod_curso', (int) $curso->CODIGO)
            ->where('cod_programacion', $prog->codigo_programacion)
            ->where('cod_personal', $codPersonal)
            ->exists();

        $cursoRef = (object) [
            'codigo_moodle' => (int) $curso->SW_CURS_AV_COD,
            'codigo_curso'  => (string) $curso->SW_CURS_COD,
        ];

        $courseMoodle = $this->resolverCursoMoodle($cursoRef);

        if (!$courseMoodle) {
            return $respuesta(false, 'curso_moodle_no_encontrado', 'No se encontró el curso en Moodle.');
        }

        $moodleUserId = $this->resolverUsuarioMoodle($personal, $dni);

        if ($moodleUserId <= 0) {
            return $respuesta(false, 'usuario_moodle_error', 'No se pudo resolver el usuario en Moodle.');
        }

        $yaEnMoodle = $this->estaMatriculadoEnMoodle($moodleUserId, (int) $courseMoodle->id);

        if ($localExiste && $yaEnMoodle) {
            return $respuesta(true, 'ya_matriculado', 'El personal ya estaba matriculado en este curso.');
        }

        if (!$yaEnMoodle && !$this->matricularEnMoodle($moodleUserId, $cursoRef, $prog)) {
            // F_Matricular_R puede devolver 0 cuando el usuario ya estaba inscrito.
            if (!$this->estaMatriculadoEnMoodle($moodleUserId, (int) $courseMoodle->id)) {
                return $respuesta(false, 'error_matricula', 'Moodle no confirmó la matrícula.');
            }
        }

        if (!$localExiste) {
            try {
                Matricula::create([
                    'cod_curso'        => (int) $curso->CODIGO,
                    'cod_programacion' => $prog->codigo_programacion,
                    'cod_personal'     => $codPersonal,
                    'usuario_id'       => $usuarioId,
                    'fecha_matricula'  => DB::raw("CONVERT(datetime, '" . now()->format('Y-m-d H:i:s') . "', 120)"),
                    'estado'           => Matricula::ESTADO_MATRICULADO,
                    'tipo_matricula'   => 'INDIVIDUAL',
                    'origen_matricula' => 'SISTEMA',
                ]);
            } catch (\Exception $e) {
                Log::error('MoodleMatriculaService: no se pudo registrar la matrícula local.', [
                    'curso_id'     => $cursoCodigo,
                    'cod_personal' => $codPersonal,
                    'error'        => $e->getMessage(),
                ]);

                return $respuesta(false, 'error_registro_local', 'Matriculado en Moodle, pero no se pudo registrar localmente.');
            }
        }

        return $respuesta(true, 'matriculado', 'Matrícula registrada correctamente.');
    }
}
