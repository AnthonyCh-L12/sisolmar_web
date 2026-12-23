{{-- Popup de solicitudes de vacaciones en espera. Solo para TIPO_CARG 05 (GERENCIA). --}}
@php
    $mostrarPopupVacaciones = (bool) ($mostrarPopupVacaciones ?? false);
    $tokenPopupVacaciones = (string) session('popup_vacaciones_login_token', 'sin-token');
@endphp

@if($mostrarPopupVacaciones)
    <script>
        document.addEventListener('DOMContentLoaded', function () {
            const permitido = @json($mostrarPopupVacaciones);

            if (!permitido || typeof Swal === 'undefined') {
                return;
            }

            const storageKey = 'solicitudesVacacionesPopupMostrado_{{ auth()->id() ?? 'usuario' }}_' + @json($tokenPopupVacaciones);
            if (sessionStorage.getItem(storageKey)) {
                return;
            }

            const escapar = function (valor) {
                return String(valor ?? '').replace(/[&<>"']/g, function (caracter) {
                    return {
                        '&': '&amp;',
                        '<': '&lt;',
                        '>': '&gt;',
                        '"': '&quot;',
                        "'": '&#39;'
                    }[caracter];
                });
            };

            const formatearFecha = function (valor) {
                return String(valor ?? '').slice(0, 10);
            };

            fetch("{{ route('notificaciones.vacacionesPendientes') }}", {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin'
            })
                .then(function (response) {
                    if (!response.ok) {
                        throw new Error('HTTP ' + response.status);
                    }
                    return response.json();
                })
                .then(function (result) {
                    if (!result.success || Number(result.total) === 0) {
                        return;
                    }

                    sessionStorage.setItem(storageKey, 'true');

                    const filas = (result.data || []).map(function (item) {
                        const detalle = "{{ url('/rrhh/Solicitud/detalle') }}" + '/' +
                            encodeURIComponent(String(item.VACA_CODIGO));

                        return '<li style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #e5e7eb;">' +
                            '<a href="' + detalle + '" style="color:#1d4ed8;font-weight:600;text-decoration:none;">' +
                                escapar(item.PERSONAL) +
                            '</a>' +
                            '<span style="color:#6b7280;font-size:12px;white-space:nowrap;">' +
                                formatearFecha(item.VACR_FEC_INI) + ' - ' + formatearFecha(item.VACR_FEC_FIN) + ' · ' + escapar(item.DIAS) + ' días' +
                            '</span>' +
                        '</li>';
                    }).join('');

                    Swal.fire({
                        icon: 'info',
                        title: 'Solicitudes de vacaciones en espera',
                        html: '<div style="text-align:left;">' +
                            '<p style="margin:0 0 10px;font-size:14px;color:#4b5563;">' +
                                'Hay <b>' + Number(result.total) + '</b> solicitud(es) pendiente(s) de procesar.' +
                            '</p>' +
                            '<ul style="list-style:none;margin:0;padding:0;max-height:260px;overflow-y:auto;">' +
                                filas +
                            '</ul>' +
                        '</div>',
                        width: 560,
                        showCancelButton: true,
                        confirmButtonText: 'Ver solicitudes',
                        cancelButtonText: 'Cerrar',
                        confirmButtonColor: '#6558D9',
                        cancelButtonColor: '#6C757D',
                        reverseButtons: true
                    }).then(function (respuesta) {
                        if (!respuesta.isConfirmed) {
                            return;
                        }

                        window.location.href = "{{ url('/rrhh/Solicitud') }}" +
                            '?buscar=1&empresa=T&sucursal=T&tipo_cargo=T&personal=T&mes={{ date('m') }}&anio={{ date('Y') }}';
                    });
                })
                .catch(function (error) {
                    console.error('Error al consultar solicitudes de vacaciones pendientes:', error);
                });
        });
    </script>
@endif
