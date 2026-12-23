<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Acceso al módulo de solicitudes de vacaciones
    |--------------------------------------------------------------------------
    |
    | Solo los usuarios cuyo personal tenga uno de estos TIPO_CARG pueden
    | entrar al módulo y recibir el popup de solicitudes en espera.
    | El código 05 corresponde a GERENCIA en si_solm.dbo.TIPO_CARGO.
    |
    */

    'tipos_cargo_autorizados' => ['05'],

    /*
    | Usuarios de sw_usuarios que se autorizan de forma explícita cuando no es
    | posible resolver su cargo (usuarios sin DNI ni coincidencia de nombre).
    */
    'usuarios_autorizados' => [],

    /*
    | Códigos de personal que no deben aparecer en el listado.
    */
    'excluir_personal' => [
        '00836', '05793', '04931', '03688', '00966',
        '07165', '13208', '15658', '14419', '14215',
    ],

    /*
    | Configuración del popup de solicitudes en espera.
    */
    'popup' => [
        'estado_pendiente' => 0,
        'limite' => 50,
    ],

    /*
    | Menú que se inyecta en el sidebar para los usuarios autorizados,
    | aunque su rol no tenga asignado el submenú en sw_roles_permisos.
    | El resto de módulos conserva sus permisos originales.
    */
    'menu' => [
        'codigo' => 7,
        'nombre' => 'Vacaciones',
        'modulo' => 'rrhh',
        'icono' => "<i class='bx bx-file'></i>",
        'orden' => 5,
        'tiene_submenu' => true,
        'grupo_modulo' => [
            'codigo' => 1,
            'nombre' => 'Recursos Humanos',
        ],
        'submenu' => [
            'id' => 35,
            'id_menu' => 7,
            'nombre' => 'Solicitud de Vacaciones',
            'vista' => 'Solicitud',
            'orden' => 1,
        ],
    ],

];
