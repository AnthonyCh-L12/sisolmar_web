<?php

namespace App\Http\Middleware;

use App\Services\AccesoSolicitudVacaciones;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerificarAccesoSolicitudVacaciones
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! app(AccesoSolicitudVacaciones::class)->usuarioAutorizado()) {
            abort(403, 'No tiene permiso para acceder a las solicitudes de vacaciones.');
        }

        return $next($request);
    }
}
