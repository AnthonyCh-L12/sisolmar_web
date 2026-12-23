@extends('layouts.vertical', ['title' => 'Gestión de Matrículas'])
@section('css')
<!-- Estilos -->
<style>
    [x-cloak] {
        display: none !important;
    }

    /* ─────────────────────────────────────────────────────────────
   Layout general
───────────────────────────────────────────────────────────── */

    body {
        height: 100vh !important;
        overflow: hidden !important;
        background: #f8fafc;
    }

    .page-content {
        height: 100vh !important;
        overflow-y: auto !important;
    }

    /* ─────────────────────────────────────────────────────────────
   Hover cards
───────────────────────────────────────────────────────────── */

    .card-hover {
        transition:
            transform .22s ease,
            box-shadow .22s ease,
            border-color .22s ease;
    }

    .card-hover:hover {
        transform: translateY(-3px);
        box-shadow:
            0 10px 30px rgba(15, 23, 42, .08),
            0 2px 6px rgba(15, 23, 42, .04);
    }

    /* ─────────────────────────────────────────────────────────────
   Scrollbar global
───────────────────────────────────────────────────────────── */

    .custom-scrollbar {
        scrollbar-width: thin;
        scrollbar-color: rgba(100, 116, 139, .35) transparent;
    }

    .custom-scrollbar::-webkit-scrollbar {
        width: 7px;
        height: 7px;
    }

    .custom-scrollbar::-webkit-scrollbar-track {
        background: transparent;
    }

    .custom-scrollbar::-webkit-scrollbar-thumb {
        background: rgba(100, 116, 139, .35);
        border-radius: 999px;
    }

    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
        background: rgba(100, 116, 139, .5);
    }

    /* ─────────────────────────────────────────────────────────────
   TABULATOR
───────────────────────────────────────────────────────────── */

    .tabulator {
        border: 1px solid rgba(226, 232, 240, .8) !important;
        border-radius: 18px !important;
        overflow: hidden !important;
        background: #ffffff !important;

        box-shadow:
            0 1px 2px rgba(15, 23, 42, .03),
            0 10px 30px rgba(15, 23, 42, .04) !important;

        font-size: 13px !important;
    }

    /* ───────────────── Header ───────────────── */

    .tabulator-header {
        background:
            linear-gradient(to bottom,
                #fcfcfd 0%,
                #f8fafc 100%) !important;

        border-top: none !important;
        border-left: none !important;
        border-right: none !important;
        border-bottom: 1px solid #eef2f7 !important;

        padding: 6px 0 4px 0 !important;
    }

    .tabulator-header .tabulator-col {
        background: transparent !important;
        border-right: none !important;
        min-height: 48px !important;
    }

    .tabulator-header .tabulator-col-content {
        padding: 12px 14px !important;
    }

    .tabulator-header .tabulator-col-title {
        width: 100% !important;

        text-align: left !important;

        font-size: 10px !important;
        font-weight: 800 !important;

        letter-spacing: .12em !important;
        text-transform: uppercase !important;

        color: #64748b !important;
    }

    /* Flechas sort */

    .tabulator-col-sorter {
        color: #94a3b8 !important;
    }

    /* ───────────────── Tabla ───────────────── */

    .tabulator-tableholder {
        overflow-x: auto !important;
        overflow-y: hidden !important;

        scrollbar-width: thin;
        scrollbar-color: rgba(100, 116, 139, .35) transparent;
    }

    .tabulator-tableholder::-webkit-scrollbar {
        height: 8px;
    }

    .tabulator-tableholder::-webkit-scrollbar-track {
        background: transparent;
    }

    .tabulator-tableholder::-webkit-scrollbar-thumb {
        background: rgba(100, 116, 139, .35);
        border-radius: 999px;
    }

    /* ───────────────── Rows ───────────────── */

    .tabulator-row {
        background: #ffffff !important;

        border-left: none !important;
        border-right: none !important;
        border-bottom: 1px solid #f8fafc !important;

        transition:
            background .18s ease,
            transform .18s ease,
            box-shadow .18s ease !important;
    }

    .tabulator-row:last-child {
        border-bottom: none !important;
    }

    .tabulator-row:hover {
        background:
            linear-gradient(to right,
                rgba(59, 130, 246, .04),
                rgba(59, 130, 246, .01)) !important;

        box-shadow:
            inset 3px 0 0 #2563eb !important;
    }

    /* ───────────────── Cells ───────────────── */

    .tabulator-row .tabulator-cell {
        border-right: none !important;

        padding-top: 14px !important;
        padding-bottom: 14px !important;
        padding-left: 14px !important;
        padding-right: 14px !important;

        vertical-align: middle !important;

        color: #1e293b !important;
    }

    /* ───────────────── Footer ───────────────── */

    .tabulator-footer {
        background: #ffffff !important;

        border-top: 1px solid #eef2f7 !important;
        border-left: none !important;
        border-right: none !important;
        border-bottom: none !important;

        padding: 14px 18px !important;
    }

    /* Contenido footer */

    .tabulator-footer-contents {
        display: flex !important;

        align-items: center !important;
        justify-content: space-between !important;

        flex-wrap: wrap !important;

        gap: 12px !important;
    }

    /* Counter */

    .tabulator-footer .tabulator-page-counter {
        color: #475569 !important;

        font-size: 12px !important;
        font-weight: 700 !important;
    }

    /* Paginador */

    .tabulator-footer .tabulator-paginator {
        display: flex !important;

        align-items: center !important;
        gap: 6px !important;
    }

    /* Select */

    .tabulator-footer select.tabulator-page-size {
        height: 38px !important;

        padding: 0 36px 0 14px !important;

        border-radius: 12px !important;
        border: 1px solid #e2e8f0 !important;

        background-color: #ffffff !important;

        font-size: 12px !important;
        font-weight: 700 !important;

        color: #334155 !important;

        appearance: none !important;

        background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2364748b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.7' d='M6 8l4 4 4-4'/%3e%3c/svg%3e") !important;

        background-position: right .7rem center !important;
        background-repeat: no-repeat !important;
        background-size: 1.1em 1.1em !important;

        transition:
            border-color .18s ease,
            box-shadow .18s ease !important;
    }

    .tabulator-footer select.tabulator-page-size:hover {
        border-color: #93c5fd !important;
    }

    .tabulator-footer select.tabulator-page-size:focus {
        outline: none !important;

        border-color: #3b82f6 !important;

        box-shadow:
            0 0 0 3px rgba(59, 130, 246, .12) !important;
    }

    /* Botones páginas */

    .tabulator-footer .tabulator-page {
        min-width: 36px !important;
        height: 36px !important;

        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;

        border-radius: 11px !important;

        border: 1px solid #e2e8f0 !important;

        background: #ffffff !important;

        color: #475569 !important;

        font-size: 12px !important;
        font-weight: 700 !important;

        transition:
            all .18s ease !important;
    }

    .tabulator-footer .tabulator-page:hover:not(.active) {
        background: #f8fafc !important;
        border-color: #cbd5e1 !important;

        transform: translateY(-1px);
    }

    .tabulator-footer .tabulator-page.active {
        background:
            linear-gradient(135deg,
                #2563eb 0%,
                #1d4ed8 100%) !important;

        border-color: #1d4ed8 !important;

        color: #ffffff !important;

        box-shadow:
            0 6px 16px rgba(37, 99, 235, .25) !important;
    }

    /* ───────────────── Placeholder ───────────────── */

    /* ───────────────── Styled Checkboxes ───────────────── */

    .checkbox-personal-row:focus-visible,
    .checkbox-select-all:focus-visible {
        outline: 2px solid rgba(59, 130, 246, .4);
        outline-offset: 1px;
    }

    /* ───────────────── Placeholder ───────────────── */

    .tabulator-placeholder {
        min-height: 110px !important;

        display: flex !important;
        align-items: center !important;
        justify-content: center !important;

        background: #ffffff !important;
    }

    .tabulator-placeholder span {
        color: #94a3b8 !important;

        font-size: 13px !important;
        font-weight: 600 !important;
    }

    #btnGuardarMatriculas:disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
    }

    .btn-desmatricular {
        transition: all .2s ease;
    }

    .btn-desmatricular:hover {
        background: #fee2e2 !important;
        color: #991b1b !important;
        transform: scale(1.04);
    }

    .btn-desmatricular:hover .estado-icon,
    .btn-desmatricular:hover .estado-label {
        display: none;
    }

    .btn-desmatricular:hover::after {
        content: "Desmatricular";
        font-size: 11px;
        font-weight: 700;
    }

    .cnt-filter-btn {
        cursor: pointer;
        transition: all .2s ease;
        user-select: none;
    }

    .cnt-filter-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, .08);
    }

    .cnt-filter-btn.active {
        box-shadow: 0 0 0 2px #fff, 0 0 0 4px currentColor;
    }

    .cnt-filter-btn[data-filter="matriculados"].active {
        border-color: #3b82f6 !important;
    }

    .cnt-filter-btn[data-filter="sin-matricular"].active {
        border-color: #f59e0b !important;
    }

    .cnt-filter-btn[data-filter="seleccionados"].active {
        border-color: #22c55e !important;
    }
</style>
@endsection

@include('layouts.shared/page-title', ['subtitle' => 'Capacitación', 'title' => 'Gestión de matrículas'])

@section('content')
<div class="px-6 py-6" x-data="{ tabActivo: 'cursos' }">
    {{-- Header --}}
    <div
        class="relative overflow-hidden rounded-2xl border border-default-200/60 bg-gradient-to-br from-white via-default-50/50 to-primary/5 shadow-sm mb-6">
        <div class="absolute top-0 right-0 w-72 h-72 bg-primary/5 rounded-full blur-3xl"></div>
        <div class="absolute bottom-0 left-1/3 w-48 h-48 bg-amber-500/5 rounded-full blur-2xl"></div>
        <div class="absolute top-1/2 right-1/4 w-32 h-32 bg-green-500/5 rounded-full blur-xl"></div>
        <div class="absolute inset-0 opacity-[0.015]"
            style="background-image: radial-gradient(circle, currentColor 1px, transparent 1px); background-size: 24px 24px;">
        </div>

        <div class="relative p-8">
            <div class="flex items-start justify-between gap-6">
                <div class="flex-1">
                    <div
                        class="inline-flex items-center gap-2 w-fit px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                        <div class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
                        <i class="ti ti-clipboard-list text-sm"></i>
                        Consulta de matrículas
                    </div>

                    <h1 class="text-3xl font-bold tracking-tight text-default-900 mt-4">
                        Gestión de Matrículas
                    </h1>

                    <p class="mt-3 text-sm leading-7 text-default-600 max-w-3xl">
                        Matrícula de participantes en los cursos de los planes de capacitación, gestionando matrículas grupales o individuales.
                    </p>

                    <div class="flex items-center gap-6 mt-5">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                                <i class="ti ti-book-2 text-lg text-primary"></i>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-default-800">Cursos</p>
                                <p class="text-[10px] text-default-500">disponibles</p>
                            </div>
                        </div>
                        <div class="w-px h-10 bg-default-200"></div>
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                                <i class="ti ti-users text-lg text-green-600"></i>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-default-800">Personal</p>
                                <p class="text-[10px] text-default-500">matriculado</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="hidden xl:flex flex-col items-center justify-center shrink-0">
                    <div
                        class="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                        <i class="ti ti-clipboard-list text-4xl text-primary/60"></i>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div class="rounded-2xl border border-default-200/60 bg-white shadow-sm p-6">
        <!-- Tab Navigation -->
        <div class="flex flex-wrap items-center gap-1 mb-4">
            <button type="button"
                @click="tabActivo = 'cursos'; setTimeout(() => { if (window.tabulatorCursos) window.tabulatorCursos.redraw(true) }, 100)"
                :class="tabActivo === 'cursos'
                ? 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-primary bg-primary/10 rounded-xl transition-all'
                : 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap text-default-500 hover:text-default-700 hover:bg-default-100 rounded-xl transition-all'">
                <i class="ti ti-book text-sm"></i>
                Cursos registrados
            </button>
            <button type="button"
                @click="tabActivo = 'personal'; setTimeout(() => { if (window.tabulatorPersonalConsulta) window.tabulatorPersonalConsulta.redraw(true) }, 100)"
                :class="tabActivo === 'personal'
                ? 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-primary bg-primary/10 rounded-xl transition-all'
                : 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap text-default-500 hover:text-default-700 hover:bg-default-100 rounded-xl transition-all'">
                <i class="ti ti-users text-sm"></i>
                Lista de personal
            </button>
        </div>

        <!-- Tab 1: Cursos registrados -->
        <div x-show="tabActivo === 'cursos'" x-transition:enter="transition ease-out duration-200"
            x-transition:enter-start="opacity-0 translate-y-2" x-transition:enter-end="opacity-100 translate-y-0"
            x-transition:leave="transition ease-in duration-150"
            x-transition:leave-start="opacity-100 translate-y-0" x-transition:leave-end="opacity-0 -translate-y-2">
            <div class="flex items-center justify-between mb-4">
                <h2 class="text-base font-bold text-default-900">Listado de cursos disponibles</h2>
            </div>

            {{-- Filtros de cursos --}}
        <div class="flex flex-col gap-3 bg-white rounded-xl p-4 border border-default-200/60 shadow-sm mb-4">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                <div class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Buscar curso</label>
                    <div class="relative">
                        <input type="text" id="txtBuscarCurso" placeholder="Nombre del curso..."
                            class="w-full h-9 pl-3 pr-8 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <button type="button" id="btnLimpiarBusquedaCurso"
                            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-default-400 hover:text-default-700 transition cursor-pointer hidden">
                            <i class="ti ti-x text-sm"></i>
                        </button>
                    </div>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Tipo de curso</label>
                    <select id="filtroTipoCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando tipos...</option>
                    </select>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Área</label>
                    <select id="filtroAreaCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando áreas...</option>
                    </select>
                </div>
                <div id="filtroSistemaCursoContainer" class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Sistema de gestión</label>
                    <select id="filtroSistemaCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando sistemas...</option>
                    </select>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Jefatura</label>
                    <select id="filtroJefaturaCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando jefaturas...</option>
                    </select>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-xs font-medium text-default-700">Año</label>
                    <select id="filtroAnioCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando años...</option>
                    </select>
                </div>
                <div id="filtroClienteCursoContainer" class="flex flex-col gap-1.5" style="display: none;">
                    <label class="text-xs font-medium text-default-700">Cliente</label>
                    <select id="filtroClienteCurso" class="w-full h-9 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Cargando clientes...</option>
                    </select>
                </div>

            </div>

            <div class="flex gap-2">
                <button id="btnLimpiarFiltrosCursos" type="button" class="h-9 px-5 inline-flex items-center justify-center gap-1.5 bg-default-100 text-default-700 text-xs font-semibold rounded-lg shadow-sm hover:bg-default-200 transition cursor-pointer">
                    <i class="ti ti-filter-off text-sm"></i>
                    Limpiar filtros
                </button>
            </div>
        </div>

            <div id="tblCursos" class="w-full"></div>
        </div>

        <!-- Tab 2: Lista de personal -->
        <div x-show="tabActivo === 'personal'" class="min-h-[400px]"
            x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 translate-y-2"
            x-transition:enter-end="opacity-100 translate-y-0" x-transition:leave="transition ease-in duration-150"
            x-transition:leave-start="opacity-100 translate-y-0" x-transition:leave-end="opacity-0 -translate-y-2">
            <div class="flex items-center justify-between mb-4">
                <h2 class="text-base font-bold text-default-900">Lista de personal</h2>
            </div>

            {{-- Filtros de personal --}}
            <div class="flex flex-col gap-3 bg-white rounded-xl p-4 border border-default-200/60 shadow-sm mb-4">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="text-xs font-medium text-default-700">Sucursal</label>
                        <div class="relative">
                            <i class="ti ti-building-store absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-default-400 pointer-events-none"></i>
                            <select id="filtroSucursalConsultaPersonal"
                                style="background-image: none !important;"
                                class="w-full pl-8 pr-8 py-1.5 h-9 text-sm border border-default-200 rounded-lg !bg-white !text-default-700 !appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todas las sucursales</option>
                            </select>
                            <i class="ti ti-chevron-down absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-default-400 pointer-events-none"></i>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <label class="text-xs font-medium text-default-700">Tipo de trabajador</label>
                        <div class="relative">
                            <i class="ti ti-briefcase absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-default-400 pointer-events-none"></i>
                            <select id="filtroTipoConsultaPersonal"
                                style="background-image: none !important;"
                                class="w-full pl-8 pr-8 py-1.5 h-9 text-sm border border-default-200 rounded-lg !bg-white !text-default-700 !appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los tipos</option>
                            </select>
                            <i class="ti ti-chevron-down absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-default-400 pointer-events-none"></i>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <label class="text-xs font-medium text-default-700">Cargo</label>
                        <div class="relative">
                            <i class="ti ti-tag absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-default-400 pointer-events-none"></i>
                            <select id="filtroCargoConsultaPersonal"
                                style="background-image: none !important;"
                                class="w-full pl-8 pr-8 py-1.5 h-9 text-sm border border-default-200 rounded-lg !bg-white !text-default-700 !appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los cargos</option>
                            </select>
                            <i class="ti ti-chevron-down absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-default-400 pointer-events-none"></i>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <label class="text-xs font-medium text-default-700">Cliente</label>
                        <div class="relative">
                            <i class="ti ti-building absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-default-400 pointer-events-none"></i>
                            <select id="filtroClienteConsultaPersonal"
                                style="background-image: none !important;"
                                class="w-full pl-8 pr-8 py-1.5 h-9 text-sm border border-default-200 rounded-lg !bg-white !text-default-700 !appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los clientes</option>
                                <option value="Sin cliente">Sin cliente</option>
                            </select>
                            <i class="ti ti-chevron-down absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-default-400 pointer-events-none"></i>
                        </div>
                    </div>
                </div>

                <div class="flex flex-col gap-1.5" x-data="searchPersonalConsulta()" id="searchPersonalConsulta">
                    <label class="text-xs font-medium text-default-700">Buscar personal</label>
                    <div class="relative" @click.outside="open = false">
                        <input type="text" id="txtBuscarConsultaPersonal" x-ref="inputBuscar" x-model="query"
                            @input="search(); posicionarDropdown()" @focus="posicionarDropdown()"
                            @keydown.enter.stop="seleccionarPrimerResultado()" @keydown.escape="open = false"
                            autocomplete="off"
                            placeholder="Buscar por nombre, código o DNI..."
                            class="w-full h-9 px-3 pr-8 text-sm border border-default-200 rounded-lg bg-white text-default-700 placeholder:text-default-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <button type="button" x-show="query" x-cloak @click="limpiarBusqueda()"
                            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-default-400 hover:text-default-700 transition cursor-pointer">
                            <i class="ti ti-x text-sm"></i>
                        </button>

                        <div x-ref="dropdown" x-show="open && results.length > 0" x-cloak
                            x-transition:enter="transition ease-out duration-100"
                            x-transition:enter-start="opacity-0 -translate-y-1"
                            x-transition:enter-end="opacity-100 translate-y-0"
                            class="fixed z-[999] bg-white border border-default-200 rounded-xl shadow-xl overflow-hidden">

                            <div class="px-3 py-2 border-b border-default-100">
                                <span class="text-[10px] font-semibold tracking-widest uppercase text-default-400">Resultados</span>
                            </div>

                            <div class="max-h-56 overflow-y-auto custom-scrollbar">
                                <template x-for="(p, idx) in results" :key="idx">
                                    <div @click="seleccionarPersonal(p)" class="flex items-center gap-3 px-3 py-2.5 cursor-pointer
                                        hover:bg-primary/5 border-b border-default-100 last:border-b-0
                                        transition-colors duration-100 group">

                                        <div class="flex-1 min-w-0">
                                            <p class="text-sm font-medium text-default-800 truncate"
                                                x-text="p.nombre_completo"></p>
                                            <p class="text-xs mt-0.5 flex flex-wrap items-center gap-x-2">
                                                <span>
                                                    <span class="text-default-400">DNI</span>
                                                    <span class="ml-1 bg-default-100 text-default-600 rounded px-1 py-0.5 font-mono text-[11px]"
                                                        x-text="p.dni || '—'"></span>
                                                </span>
                                                <span x-show="p.codigo">
                                                    <span class="text-default-400">Cód.</span>
                                                    <span class="ml-1 bg-default-100 text-default-600 rounded px-1 py-0.5 font-mono text-[11px]"
                                                        x-text="p.codigo"></span>
                                                </span>
                                            </p>
                                        </div>

                                        <i class="ti ti-chevron-right text-xs text-default-300
                                            group-hover:text-primary group-hover:translate-x-0.5
                                            transition-all duration-150 shrink-0"></i>
                                    </div>
                                </template>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="flex gap-2">
                    <button id="btnLimpiarFiltrosConsultaPersonal" type="button"
                        class="h-9 px-5 inline-flex items-center justify-center gap-1.5 bg-default-100 text-default-700 text-xs font-semibold rounded-lg shadow-sm hover:bg-default-200 transition cursor-pointer">
                        <i class="ti ti-filter-off text-sm"></i>
                        Limpiar filtros
                    </button>
                </div>
            </div>

            <div id="tblPersonalConsulta" class="w-full min-h-[400px]"></div>
        </div>
    </div>
</div>

<div id="modal-lista-matriculados" x-data="modalListaMatriculados()" x-show="open" x-cloak
    class="fixed inset-0 z-[120] flex items-center justify-center p-4"
    x-transition:enter="transition ease-out duration-300" x-transition:enter-start="opacity-0"
    x-transition:enter-end="opacity-100" x-transition:leave="transition ease-in duration-200"
    x-transition:leave-start="opacity-100" x-transition:leave-end="opacity-0" style="background: rgba(36,39,70,0.45);">

    <div class="relative flex flex-col shadow-2xl shadow-primary/10 rounded-2xl overflow-hidden w-full max-w-7xl border border-default-200 bg-white transition-all duration-300 max-h-[90vh]"
        x-transition:enter="transition ease-out duration-300"
        x-transition:enter-start="opacity-0 scale-95 translate-y-4"
        x-transition:enter-end="opacity-100 scale-100 translate-y-0"
        x-transition:leave="transition ease-in duration-200"
        x-transition:leave-start="opacity-100 scale-100 translate-y-0"
        x-transition:leave-end="opacity-0 scale-95 translate-y-4">

        <!-- Loader full-modal -->
        <div x-show="isLoading"
            x-transition:enter="transition ease-out duration-200"
            x-transition:enter-start="opacity-0"
            x-transition:enter-end="opacity-100"
            x-transition:leave="transition ease-in duration-200"
            x-transition:leave-start="opacity-100"
            x-transition:leave-end="opacity-0"
            class="absolute inset-0 z-30 bg-white flex flex-col items-center justify-center text-center px-8">
            <div class="w-12 h-12 rounded-full border-4 border-slate-200 border-t-slate-700 animate-spin"></div>
            <p class="mt-5 text-base font-bold text-default-900" x-text="loadingTitle">Cargando información...</p>
            <p class="mt-2 text-xs leading-5 text-default-400 max-w-md">Estamos trayendo la programación vigente y el personal del curso. En un momento continuamos.</p>
        </div>


        <!-- Header -->
        <div class="flex justify-between items-start py-5 px-6 border-b border-default-100 shrink-0 bg-gradient-to-r from-white to-default-50/30">
            <div>
                <h3 class="text-xl font-bold text-default-900">Gestionar matriculados</h3>
                <p class="text-sm text-default-500 mt-1">Gestión de personal matriculado en el curso</p>
            </div>
            <button type="button" @click="cerrar()"
                class="flex-shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-default-400 hover:text-default-700 hover:bg-default-100 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors cursor-pointer">
                <i class="ti ti-x text-lg"></i>
            </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto custom-scrollbar flex-1">
            <!-- Detalles del Curso -->
            <div class="bg-default-50/50 p-5 rounded-xl border border-default-200/60 mb-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="lg:col-span-4">
                    <h4 class="text-xs font-bold text-default-500 uppercase tracking-wider flex items-center gap-2">
                        <i class="ti ti-info-circle text-primary"></i>
                        Detalles del Curso
                    </h4>
                </div>
                <div>
                    <span class="block text-[11px] text-default-500 font-medium">Nombre del Curso</span>
                    <span class="font-semibold text-default-900 text-sm" x-text="nombre"></span>
                </div>
                <div>
                    <span class="block text-[11px] text-default-500 font-medium">Responsable del Curso</span>
                    <span class="font-semibold text-default-900 text-sm" x-text="responsable"></span>
                </div>
                <div>
                    <span class="block text-[11px] text-default-500 font-medium">Área Responsable</span>
                    <span class="font-semibold text-default-900 text-sm" x-text="area"></span>
                </div>
                <div>
                    <span class="block text-[11px] text-default-500 font-medium">Sistema de Gestión</span>
                    <span class="font-semibold text-default-900 text-sm" x-text="sistema"></span>
                </div>
                <div class="lg:col-span-4">
                    <span class="block text-[11px] text-default-500 font-medium">Descripción</span>
                    <span class="text-default-700 text-sm" x-text="descripcion"></span>
                </div>
            </div>

            <!-- Programación vigente -->
            <div class="flex flex-col gap-1 bg-default-50 border border-default-200/60 rounded-xl px-4 py-3">
                <p class="text-[11px] font-semibold text-default-400 uppercase tracking-widest">Programación vigente del curso</p>
                <div id="infoProgramacionVigente" class="flex items-center gap-2 text-sm font-semibold text-default-900">
                    <i class="ti ti-calendar-event text-primary"></i>
                    <span id="txtProgramacionVigente">—</span>
                </div>
            </div>

            <!-- Filtros -->
            <div class="space-y-3 mb-3 mt-3">
                <!-- Filtros secundarios -->
                <div class="border border-default-200/60 rounded-xl bg-default-50/50 px-4 pt-2.5 pb-3">
                    <p class="text-[11px] font-semibold text-default-400 uppercase tracking-widest mb-2">Filtros</p>
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div>
                            <select id="slcFiltroCliente" class="w-full px-2.5 text-xs border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los clientes</option>
                            </select>
                        </div>
                        <div>
                            <select id="slcFiltroSucursal" class="w-full px-2.5 text-xs border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todas las sucursales</option>
                            </select>
                        </div>
                        <div>
                            <select id="slcFiltroCargo" class="w-full px-2.5 text-xs border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los cargos</option>
                            </select>
                        </div>
                        <div>
                            <select id="slcFiltroTipoTrabajador" class="w-full px-2.5 text-xs border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                                <option value="">Todos los tipos</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Buscador -->
                <div class="border border-default-200/60 rounded-xl bg-default-50/50 px-4 pt-2.5 pb-3">
                    <p class="text-[11px] font-semibold text-default-400 uppercase tracking-widest mb-2">Búsqueda de personal</p>

                    <div class="relative">
                        <input type="text" id="txtBuscarPersonal"
                            placeholder="Buscar por nombre, código o DNI..."
                            class="w-full pl-8 pr-8 text-[11px] border border-default-200 rounded-xl bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition shadow-sm placeholder:text-default-400">
                        <button type="button" id="btnLimpiarBusqueda"
                            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-default-400 hover:text-default-700 transition cursor-pointer hidden">
                            <i class="ti ti-x text-sm"></i>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Acciones de selección -->
            <div class="flex flex-wrap items-center gap-2 mb-4" id="infoModoMatricula">
                <button type="button" id="btnSeleccionarFiltrados" class="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg border border-primary/20 bg-primary/5 text-primary text-xs font-semibold shadow-sm hover:bg-primary/10 transition disabled:opacity-50 disabled:cursor-not-allowed">
                    <i class="ti ti-checks text-sm"></i>
                    <span>Seleccionar filtrados (0)</span>
                </button>
            </div>

            <!-- Tabla -->
            <div class="border border-default-200/60 rounded-xl overflow-hidden shadow-sm bg-white">
                <div id="tblPersonalMatriculado" class="w-full min-h-[400px]"></div>
            </div>
        </div>

        <!-- Footer -->
        <div class="flex justify-end items-center gap-3 px-6 py-4 border-t border-default-100 shrink-0 bg-default-50/50">
            <div id="lblNotificarMatricula" class="mr-auto flex flex-col gap-2">
                <label class="flex items-center gap-2 text-xs font-medium text-default-500 cursor-pointer select-none" title="Se enviará un resumen al correo indicado al finalizar (solo si son más de 10 personas)">
                    <input type="checkbox" id="chkNotificarMatricula" x-model="notificarCorreo" class="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary">
                    Avisar por correo al finalizar
                </label>
                <div x-show="notificarCorreo" x-transition x-cloak class="flex flex-col gap-1">
                    <label for="napCorreoNotificacion" class="text-[11px] font-medium text-default-500">Correo para el aviso</label>
                    <input id="napCorreoNotificacion" type="email" x-model.trim="correoNotificacion" placeholder="tu.correo@solsecurity.pe"
                        class="h-9 w-64 px-3 text-sm border border-default-200 rounded-lg bg-white text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                    <p class="text-[10px] text-default-400">Recibirás el resumen de la matrícula en este correo.</p>
                </div>
            </div>
            <button type="button" @click="cerrar()"
                class="h-9 px-4 inline-flex items-center justify-center gap-1.5 bg-white border border-default-200 text-default-700 text-sm font-medium rounded-lg shadow-sm hover:bg-default-50 transition cursor-pointer">
                Cerrar
            </button>
            <button type="button" id="btnGuardarMatriculas"
                class="h-9 px-4 inline-flex items-center justify-center gap-1.5 bg-primary text-white text-sm font-medium rounded-lg shadow-sm hover:bg-primary/90 focus:ring-2 focus:ring-primary/30 transition cursor-pointer">
                <i class="ti ti-user-plus"></i> Matricular personal (0)
            </button>
        </div>
    </div>
</div>

@include('capacitacion.partials.modal_participantes_moodle')
@include('capacitacion.partials.modal_personal_no_matriculado')

<!-- Modal de cursos por persona -->
<div id="modal-usuario-consulta" x-data="modalUsuarioConsulta()" x-show="open" x-cloak
    class="fixed inset-0 z-[100] flex items-center justify-center p-4"
    x-transition:enter="transition ease-out duration-300" x-transition:enter-start="opacity-0"
    x-transition:enter-end="opacity-100" x-transition:leave="transition ease-in duration-200"
    x-transition:leave-start="opacity-100" x-transition:leave-end="opacity-0" style="background: rgba(36,39,70,0.45);">

    <div class="flex flex-col shadow-2xl shadow-primary/10 rounded-2xl overflow-hidden w-full max-w-7xl border border-default-200 bg-white transition-all duration-300 max-h-[90vh]"
        x-transition:enter="transition ease-out duration-300"
        x-transition:enter-start="opacity-0 scale-95 translate-y-4"
        x-transition:enter-end="opacity-100 scale-100 translate-y-0"
        x-transition:leave="transition ease-in duration-200"
        x-transition:leave-start="opacity-100 scale-100 translate-y-0"
        x-transition:leave-end="opacity-0 scale-95 translate-y-4">

        <!-- Header con perfil -->
        <div class="flex justify-between items-start py-5 px-6 border-b border-default-100 shrink-0">
            <div class="flex items-start gap-4 flex-1 min-w-0">
                <div class="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                    <span x-text="getIniciales()"></span>
                </div>
                <div class="min-w-0 flex-1">
                    <h3 class="text-[15px] font-semibold text-default-900 leading-tight truncate"
                        x-text="personal.nombre_completo">Cargando...</h3>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                        <p class="text-[10px] font-bold text-default-500 uppercase tracking-widest"
                            x-text="'DNI: ' + (personal.dni || '—')"></p>
                        <template x-if="personal.email">
                            <div class="flex items-center gap-x-2">
                                <span class="text-default-300">|</span>
                                <p class="text-[10px] font-bold text-default-400 uppercase tracking-widest truncate"
                                    x-text="personal.email"></p>
                            </div>
                        </template>
                    </div>
                </div>
            </div>
            <button type="button" @click="cerrar()"
                class="flex-shrink-0 w-7 h-7 inline-flex items-center justify-center rounded-lg text-default-400 hover:text-default-700 hover:bg-default-100 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors cursor-pointer">
                <i class="ti ti-x text-base"></i>
            </button>
        </div>

        <!-- Info Personal + Stats Resumen -->
        <div class="px-6 pt-4 pb-2 shrink-0">
            <div class="flex flex-col xl:flex-row xl:items-start gap-4">
                <div class="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-default-50 border border-default-200/60">
                        <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <i class="ti ti-building-store text-sm text-primary"></i>
                        </div>
                        <div class="min-w-0">
                            <p class="text-[9px] text-default-400 uppercase tracking-wider font-bold">Sucursal</p>
                            <p class="text-xs font-semibold text-default-700 truncate"
                                x-text="personal.sucursal || 'No registrada'"></p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-default-50 border border-default-200/60">
                        <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <i class="ti ti-tag text-sm text-primary"></i>
                        </div>
                        <div class="min-w-0">
                            <p class="text-[9px] text-default-400 uppercase tracking-wider font-bold">Cargo</p>
                            <p class="text-xs font-semibold text-default-700 truncate"
                                x-text="personal.cargo || 'No registrado'"></p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-default-50 border border-default-200/60">
                        <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <i class="ti ti-briefcase text-sm text-primary"></i>
                        </div>
                        <div class="min-w-0">
                            <p class="text-[9px] text-default-400 uppercase tracking-wider font-bold">Tipo de trabajador</p>
                            <p class="text-xs font-semibold text-default-700 truncate"
                                x-text="personal.tipo_trabajador || 'No registrado'"></p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-default-50 border border-default-200/60">
                        <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <i class="ti ti-building text-sm text-primary"></i>
                        </div>
                        <div class="min-w-0">
                            <p class="text-[9px] text-default-400 uppercase tracking-wider font-bold">Cliente</p>
                            <p class="text-xs font-semibold text-default-700 truncate"
                                x-text="personal.cliente || 'Sin cliente'"></p>
                        </div>
                    </div>
                </div>

                <div class="w-px h-16 bg-default-200 self-center hidden xl:block"></div>

                <div class="flex items-center gap-3">
                    <div class="text-center px-2">
                        <p class="text-lg font-bold text-primary" x-text="totales.Total ?? 0">0</p>
                        <p class="text-[8px] text-default-400 uppercase tracking-wider font-bold">Total</p>
                    </div>
                    <div class="w-px h-10 bg-default-200"></div>
                    <div class="text-center px-2">
                        <p class="text-lg font-bold text-green-500" x-text="totales.matriculados ?? 0">0</p>
                        <p class="text-[8px] text-default-400 uppercase tracking-wider font-bold">Matriculados</p>
                    </div>
                    <div class="text-center px-2">
                        <p class="text-lg font-bold text-amber-500" x-text="totales.no_matriculados ?? 0">0</p>
                        <p class="text-[8px] text-default-400 uppercase tracking-wider font-bold">No matriculados</p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Cursos del alumno -->
        <div class="flex flex-col flex-1 min-h-0">
            <div class="shrink-0 px-6 pt-4 pb-2">
                <div class="flex items-center justify-between mb-3">
                    <h4 class="text-xs font-bold text-default-600 uppercase tracking-wider flex items-center gap-2">
                        <i class="ti ti-book text-primary text-sm"></i>
                        Cursos del colaborador
                    </h4>
                    <div class="flex items-center gap-3">
                        <button type="button" @click="toggleTodos()" x-show="cursosCargado && cursosDisponibles.length > 0"
                            :disabled="matriculando"
                            class="px-2.5 py-1.5 rounded-lg border border-primary/20 bg-primary/5 text-primary text-[10px] font-semibold hover:bg-primary/10 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                            <i class="ti ti-checks mr-0.5"></i>
                            <span x-text="todosSeleccionados ? 'Desmarcar disponibles' : 'Seleccionar disponibles'"></span>
                        </button>
                        <span class="text-[10px] text-default-400 font-medium"
                            x-text="cursosFiltrados.length + ' de ' + cursos.length + ' curso(s)'"></span>
                    </div>
                </div>

                <div x-show="cursosCargado" class="flex flex-wrap items-center gap-2 pb-2 border-b border-default-100">
                    <div class="flex items-center gap-1">
                        <button type="button" @click="filtroMatriculado = 'todos'"
                            :class="filtroMatriculado === 'todos'
                                ? 'px-3 py-1.5 rounded-lg bg-primary text-white text-[10px] font-semibold transition-all'
                                : 'px-3 py-1.5 rounded-lg bg-default-100 text-default-500 text-[10px] font-semibold hover:bg-default-200 transition-all'">
                            Todos
                        </button>
                        <button type="button" @click="filtroMatriculado = 'matriculados'"
                            :class="filtroMatriculado === 'matriculados'
                                ? 'px-3 py-1.5 rounded-lg bg-green-500 text-white text-[10px] font-semibold transition-all'
                                : 'px-3 py-1.5 rounded-lg bg-green-50 text-green-600 text-[10px] font-semibold hover:bg-green-100 transition-all'">
                            <i class="ti ti-circle-check mr-0.5"></i> Matriculados
                        </button>
                        <button type="button" @click="filtroMatriculado = 'no-matriculados'"
                            :class="filtroMatriculado === 'no-matriculados'
                                ? 'px-3 py-1.5 rounded-lg bg-amber-500 text-white text-[10px] font-semibold transition-all'
                                : 'px-3 py-1.5 rounded-lg bg-amber-50 text-amber-600 text-[10px] font-semibold hover:bg-amber-100 transition-all'">
                            <i class="ti ti-user-off mr-0.5"></i> No matriculados
                        </button>
                    </div>
                    <div class="flex-1"></div>
                    <select x-model="filtroTipoCurso"
                        class="w-40 py-1.5 text-xs border border-default-200 rounded-lg !bg-white !text-default-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                        <option value="">Todos los tipos</option>
                        <template x-for="t in tiposCurso" :key="t">
                            <option x-text="t" :value="t"></option>
                        </template>
                    </select>
                    <div class="relative">
                        <i class="ti ti-search absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-default-400 pointer-events-none"></i>
                        <input x-model="busquedaCurso" placeholder="Buscar curso..."
                            class="w-56 pl-7 pr-3 py-1.5 text-xs border border-default-200 rounded-lg !bg-white !text-default-700 placeholder:text-default-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50">
                    </div>
                </div>
            </div>

            <div class="flex-1 overflow-y-auto custom-scrollbar px-6 pb-4">
                <div x-show="!cursosCargado" class="flex flex-col items-center justify-center py-10 text-default-400">
                    <i class="ti ti-loader animate-spin text-2xl mb-2"></i>
                    <p class="text-sm">Cargando cursos...</p>
                </div>

                <div x-show="cursosCargado && cursos.length === 0"
                    class="flex flex-col items-center justify-center py-10 text-default-400">
                    <i class="ti ti-book-off text-3xl opacity-30 mb-2"></i>
                    <p class="text-sm">No se encontraron cursos para este colaborador</p>
                </div>

                <div x-show="cursosCargado && cursosFiltrados.length === 0 && cursos.length > 0"
                    class="flex flex-col items-center justify-center py-10 text-default-400">
                    <i class="ti ti-filter-off text-3xl opacity-30 mb-2"></i>
                    <p class="text-sm">Ningún curso coincide con los filtros</p>
                </div>

                <div x-show="cursosCargado && cursosFiltrados.length > 0" class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead class="bg-default-50 sticky top-0 z-10">
                            <tr class="border-b border-default-200 text-[10px] font-semibold text-default-500 uppercase tracking-widest">
                                <th class="text-center py-2.5 px-2 w-10">Sel.</th>
                                <th class="text-left py-2.5 px-3 w-10">#</th>
                                <th class="text-left py-2.5 px-3 w-24">Código</th>
                                <th class="text-left py-2.5 px-3">Nombre del curso</th>
                                <th class="text-center py-2.5 px-3">Tipo de curso</th>
                                <th class="text-center py-2.5 px-3">Cliente</th>
                                <th class="text-center py-2.5 px-3 w-32">Matrícula</th>
                                <th class="text-center py-2.5 px-3 w-36">Inicio inscripción</th>
                                <th class="text-center py-2.5 px-3 w-36">Fin inscripción</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-default-100">
                            <template x-for="(c, index) in cursosFiltrados" :key="index">
                                <tr class="hover:bg-default-50 transition-colors" :class="seleccionados.includes(c.local_id) ? 'bg-primary/5' : ''">
                                    <td class="py-2.5 px-2 text-center">
                                        <input type="checkbox" x-show="c.puede_matricular"
                                            :checked="seleccionados.includes(c.local_id)"
                                            @change="toggleCurso(c.local_id, $event.target.checked)"
                                            :disabled="matriculando"
                                            class="w-4 h-4 rounded border-default-300 text-primary focus:ring-primary cursor-pointer disabled:cursor-not-allowed">
                                        <span x-show="!c.puede_matricular" class="text-[10px] text-default-300">—</span>
                                    </td>
                                    <td class="py-2.5 px-3 text-default-400 text-xs font-mono" x-text="index + 1"></td>
                                    <td class="py-2.5 px-3">
                                        <p class="font-medium text-default-800 text-xs" x-text="c.codigo || '—'"></p>
                                    </td>
                                    <td class="py-2.5 px-3">
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <p class="font-medium text-default-800 text-xs"
                                                x-text="c.nombre_curso || c.descripcion || '—'"></p>
                                            <template x-if="c.sin_info_extra">
                                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-default-100 text-default-500 border border-default-200">
                                                    <i class="ti ti-info-circle text-[8px]"></i>
                                                    Sin info. extra
                                                </span>
                                            </template>
                                        </div>
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <p class="font-medium text-default-800 text-xs" x-text="c.tipo_curso || '—'"></p>
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <p class="text-xs text-default-600" x-text="c.cliente || '—'"></p>
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <span x-show="c.matriculado === true"
                                            class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-semibold bg-green-50 text-green-700 border border-green-200">
                                            <i class="ti ti-circle-check text-[8px]"></i>
                                            Matriculado
                                        </span>
                                        <span x-show="c.matriculado === false"
                                            class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                            <i class="ti ti-user-off text-[8px]"></i>
                                            No matriculado
                                        </span>
                                        <template x-if="c.matriculado === false && !c.puede_matricular">
                                            <span class="block mt-1 text-[9px] text-default-400"
                                                x-text="motivoLabel(c.motivo_no_matriculable)"></span>
                                        </template>
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <span class="text-xs text-default-600" x-text="formatearFecha(c.fecha_inicio_inscripcion)"></span>
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <span class="text-xs text-default-600" x-text="formatearFecha(c.fecha_fin_inscripcion)"></span>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Footer -->
        <div class="flex justify-end items-center gap-2 py-4 px-6 border-t border-default-100 bg-white shrink-0">
            <div class="mr-auto flex items-center gap-2" x-show="matriculando" x-cloak>
                <i class="ti ti-loader animate-spin text-sm text-primary"></i>
                <span class="text-xs text-default-500 font-medium"
                    x-text="'Matriculando ' + progreso + ' de ' + totalSeleccion + ' curso(s)...'"></span>
            </div>
            <button type="button" @click="cerrar()" :disabled="matriculando"
                class="px-4 h-9 inline-flex justify-center items-center rounded-lg font-semibold bg-default-100 text-default-600 hover:bg-default-200 transition-all text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                Cerrar
            </button>
            <button type="button" @click="matricularSeleccionados()" :disabled="matriculando || seleccionados.length === 0"
                class="px-4 h-9 inline-flex justify-center items-center gap-1.5 rounded-lg font-semibold bg-primary text-white hover:bg-primary/90 transition-all text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                <i class="ti ti-user-plus text-sm"></i>
                <span x-text="'Matricular en ' + seleccionados.length + ' curso(s)'"></span>
            </button>
        </div>
    </div>
</div>

<script>
    window.modalListaMatriculados = function() {
        return {
            open: false,
            isLoading: false,
            loadingTitle: 'Cargando información...',
            cursoId: null,
            nombre: '',
            area: '',
            sistema: '',
            responsable: '',
            descripcion: '',
            notificarCorreo: false,
            correoNotificacion: '',

            mostrar(data) {
                this.open = true;
                this.isLoading = true;

                this.notificarCorreo = false;
                this.correoNotificacion = '';
                this.cursoId = data.LocalId;
                this.nombre = data.Nombre || '';
                this.area = data.Area || '';
                this.sistema = data.Sistema || '';
                this.responsable = data.Responsable || '';
                this.descripcion = data.Descripcion || '';
                this.codResponsable = data.Cod_Responsable || '';

                if (window._iniciarTextoLoader) window._iniciarTextoLoader(this);
            },

            cerrar() {
                this.open = false;
                this.isLoading = false;
                this.notificarCorreo = false;
                this.correoNotificacion = '';
                if (window._detenerTextoLoader) window._detenerTextoLoader();
                if (window.limpiarModalMatriculados) window.limpiarModalMatriculados();
            },
        }
    }

    window.modalUsuarioConsulta = function() {
        return {
            open: false,
            personal: {},
            codPersonal: '',
            cursos: [],
            totales: {},
            cursosCargado: false,
            filtroMatriculado: 'todos',
            filtroTipoCurso: '',
            busquedaCurso: '',
            seleccionados: [],
            matriculando: false,
            progreso: 0,
            totalSeleccion: 0,

            getIniciales() {
                if (!this.personal.nombre_completo) return '?';
                const partes = this.personal.nombre_completo.trim().split(/\s+/).filter(Boolean);
                if (partes.length >= 2) {
                    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
                }
                return partes[0][0].toUpperCase();
            },

            get tiposCurso() {
                return [...new Set(this.cursos
                    .map(c => c.tipo_curso || (c.sin_info_extra ? 'Sin info. extra' : null))
                    .filter(Boolean))].sort();
            },

            get cursosDisponibles() {
                return this.cursos.filter(c => c.puede_matricular === true && c.local_id);
            },

            get todosSeleccionados() {
                const disponibles = this.cursosDisponibles;
                return disponibles.length > 0 && disponibles.every(c => this.seleccionados.includes(c.local_id));
            },

            get cursosFiltrados() {
                return this.cursos.filter(c => {
                    if (this.filtroMatriculado === 'matriculados' && c.matriculado !== true) return false;
                    if (this.filtroMatriculado === 'no-matriculados' && c.matriculado !== false) return false;

                    if (this.filtroTipoCurso) {
                        const tipo = c.tipo_curso || (c.sin_info_extra ? 'Sin info. extra' : '');
                        if (tipo !== this.filtroTipoCurso) return false;
                    }

                    const q = this.busquedaCurso.toLowerCase().trim();
                    if (q) {
                        const nombre = (c.nombre_curso || c.descripcion || '').toLowerCase();
                        const codigo = String(c.codigo || '').toLowerCase();
                        if (!nombre.includes(q) && !codigo.includes(q)) return false;
                    }

                    return true;
                });
            },

            formatearFecha(val) {
                if (!val) return '—';
                const d = new Date(String(val).replace(' ', 'T'));
                if (Number.isNaN(d.getTime())) return '—';
                return d.toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                });
            },

            motivoLabel(motivo) {
                const labels = {
                    ya_matriculado: 'Ya matriculado',
                    sin_info_extra: 'Sin información local',
                    sin_aula_virtual: 'Sin aula virtual',
                    sin_programacion: 'Sin programación vigente',
                };
                return labels[motivo] || 'No disponible para matrícula';
            },

            toggleCurso(localId, checked) {
                if (!localId || this.matriculando) return;
                if (checked) {
                    if (!this.seleccionados.includes(localId)) this.seleccionados.push(localId);
                } else {
                    this.seleccionados = this.seleccionados.filter(id => id !== localId);
                }
            },

            toggleTodos() {
                if (this.matriculando) return;
                if (this.todosSeleccionados) {
                    this.seleccionados = [];
                } else {
                    this.seleccionados = this.cursosDisponibles.map(c => c.local_id);
                }
            },

            cargarCursos() {
                this.cursosCargado = false;
                const dni = this.personal.dni || '';

                return fetch(`${VITE_URL_APP}/api/obtener-cursos-alumno-new?dni=${encodeURIComponent(dni)}&detalle_total=true`)
                    .then(r => r.json())
                    .then(res => {
                        if (res.success) {
                            this.cursos = res.Cursos || [];
                            this.totales = res.Totales || {};
                        } else {
                            this.cursos = [];
                            this.totales = {};
                        }
                    })
                    .catch(() => {
                        this.cursos = [];
                        this.totales = {};
                    })
                    .finally(() => {
                        this.cursosCargado = true;
                    });
            },

            async matricularSeleccionados() {
                if (this.matriculando || !this.seleccionados.length) return;

                const cursos = this.seleccionados
                    .map(id => this.cursos.find(c => c.local_id === id))
                    .filter(Boolean);

                if (!this.codPersonal || !cursos.length) {
                    await Swal.fire({
                        icon: 'warning',
                        title: 'No se puede matricular',
                        text: 'Falta el código de personal o los cursos seleccionados.',
                        confirmButtonColor: '#6366f1',
                    });
                    return;
                }

                const lista = document.createElement('div');
                lista.className = 'text-left text-xs max-h-48 overflow-y-auto';
                cursos.forEach(c => {
                    const p = document.createElement('p');
                    p.textContent = '• ' + (c.nombre_curso || c.descripcion || c.codigo || '—');
                    lista.appendChild(p);
                });

                const confirm = await Swal.fire({
                    icon: 'question',
                    title: `¿Matricular en ${cursos.length} curso(s)?`,
                    html: lista,
                    showCancelButton: true,
                    confirmButtonText: 'Sí, matricular',
                    cancelButtonText: 'Cancelar',
                    confirmButtonColor: '#6366f1',
                });

                if (!confirm.isConfirmed) return;

                const nombreDe = c => c.nombre_curso || c.descripcion || c.codigo || '—';
                const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
                const matriculados = [];
                const yaMatriculados = [];
                const errores = [];

                this.matriculando = true;
                this.progreso = 0;
                this.totalSeleccion = cursos.length;

                for (let i = 0; i < cursos.length; i++) {
                    const c = cursos[i];
                    this.progreso = i + 1;

                    try {
                        const res = await fetch(`${VITE_URL_APP}/api/capacitacion/matricular-persona-curso`, {
                            method: 'POST',
                            credentials: 'same-origin',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json',
                                'X-Requested-With': 'XMLHttpRequest',
                                'X-CSRF-TOKEN': token,
                            },
                            body: JSON.stringify({
                                codPersonal: this.codPersonal,
                                cursoId: c.local_id,
                            }),
                        });
                        const data = await res.json().catch(() => ({}));

                        if (res.ok && data.success) {
                            const actual = this.cursos.find(x => x.local_id === c.local_id);
                            if (actual) {
                                actual.matriculado = true;
                                actual.puede_matricular = false;
                                actual.motivo_no_matriculable = 'ya_matriculado';
                            }
                            if (data.estado === 'ya_matriculado') yaMatriculados.push(nombreDe(c));
                            else matriculados.push(nombreDe(c));
                        } else {
                            errores.push({ nombre: nombreDe(c), mensaje: data.message || 'No se pudo matricular' });
                        }
                    } catch (e) {
                        errores.push({ nombre: nombreDe(c), mensaje: 'Error de comunicación con el servidor' });
                    }
                }

                this.matriculando = false;
                this.seleccionados = [];
                await this.cargarCursos();

                const resumen = document.createElement('div');
                resumen.className = 'text-left text-xs space-y-1';
                const addLine = (label, value) => {
                    const p = document.createElement('p');
                    const strong = document.createElement('strong');
                    strong.textContent = label + ': ';
                    p.appendChild(strong);
                    p.appendChild(document.createTextNode(value));
                    resumen.appendChild(p);
                };

                addLine('Matriculados', String(matriculados.length));
                addLine('Ya estaban matriculados', String(yaMatriculados.length));
                addLine('Con errores', String(errores.length));

                if (errores.length) {
                    const ul = document.createElement('ul');
                    ul.className = 'list-disc pl-5 mt-2 max-h-32 overflow-y-auto text-default-500';
                    errores.forEach(e => {
                        const li = document.createElement('li');
                        li.textContent = `${e.nombre}: ${e.mensaje}`;
                        ul.appendChild(li);
                    });
                    resumen.appendChild(ul);
                }

                await Swal.fire({
                    icon: errores.length ? 'warning' : 'success',
                    title: 'Matrícula finalizada',
                    html: resumen,
                    confirmButtonColor: '#6366f1',
                });
            },

            mostrar(data) {
                this.personal = data || {};
                this.codPersonal = String(this.personal.codigo || '').padStart(5, '0');
                this.cursos = [];
                this.totales = {};
                this.cursosCargado = false;
                this.filtroMatriculado = 'todos';
                this.filtroTipoCurso = '';
                this.busquedaCurso = '';
                this.seleccionados = [];
                this.matriculando = false;
                this.progreso = 0;
                this.totalSeleccion = 0;
                this.open = true;

                this.cargarCursos();
            },

            cerrar() {
                if (this.matriculando) return;
                this.open = false;
            },
        };
    };

    window.searchPersonalConsulta = function() {
        return {
            open: false,
            query: '',
            results: [],

            search() {
                const q = this.query.toLowerCase().trim();
                if (q.length < 2) {
                    this.results = [];
                    this.open = false;
                    return;
                }

                const personalData = window.tabulatorPersonalConsulta?.getData() || [];
                this.results = personalData.filter(p =>
                    (p.nombre_completo || '').toLowerCase().includes(q) ||
                    String(p.dni || '').toLowerCase().includes(q) ||
                    String(p.codigo || '').toLowerCase().includes(q)
                ).slice(0, 20);

                this.open = this.results.length > 0;
                if (this.open) this.posicionarDropdown();
            },

            seleccionarPrimerResultado() {
                if (this.results.length > 0) {
                    this.seleccionarPersonal(this.results[0]);
                }
            },

            seleccionarPersonal(p) {
                this.open = false;
                this.query = '';
                this.results = [];

                const modalEl = document.getElementById('modal-usuario-consulta');
                let alpineComponent = modalEl?._x_dataStack?.[0];

                if (!alpineComponent?.mostrar && window.Alpine) {
                    try {
                        alpineComponent = window.Alpine.$data(modalEl);
                    } catch (e) {
                        alpineComponent = null;
                    }
                }

                if (alpineComponent?.mostrar) {
                    alpineComponent.mostrar(p);
                }
            },

            limpiarBusqueda() {
                this.query = '';
                this.results = [];
                this.open = false;
                this.$refs.inputBuscar?.focus();
            },

            posicionarDropdown() {
                this.$nextTick(() => {
                    const input = this.$refs.inputBuscar;
                    const dropdown = this.$refs.dropdown;
                    if (!input || !dropdown) return;

                    const rect = input.getBoundingClientRect();
                    dropdown.style.top = (rect.bottom + window.scrollY + 4) + 'px';
                    dropdown.style.left = (rect.left + window.scrollX) + 'px';
                    dropdown.style.width = Math.max(rect.width, 280) + 'px';
                });
            },
        };
    };
</script>
@endsection
@section('script')
@vite(['resources/js/functions/capacitacion/consulta_matriculas.js'])
@endsection