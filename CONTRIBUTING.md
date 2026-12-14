# Colaborar en AquaSmart

Leer [AGENTS.md](AGENTS.md), [README](README.md) y la
[guía del código](documentation/07_codebase_guide.md), también si se utiliza un agente.

1. Actualizar main limpio y crear una rama independiente por cambio.
2. Instalar con Instalar-AquaSmart.bat; ejecutar con Iniciar-AquaSmart.bat.
   No copiar .env, entornos, bases, fotos ni credenciales de otro equipo. No requiere Supabase.
3. Mantener cambios pequeños, contratos y documentación. Probar con datos sintéticos
   y bases temporales; nunca detener la sesión personal para una prueba.
4. Ejecutar desde la raíz en Windows:

   ~~~powershell
   .\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
   ~~~

5. Revisar archivos sensibles y realizar commit manual. Publicar rama, abrir PR hacia main,
   solicitar revisión y esperar CI aprobado antes de fusionar. Después actualizar main.

[CI y protección manual de main](documentation/17_continuous_integration.md).
No añadir dependencias o servicios de pago sin autorización. Docker sigue aplazado.
