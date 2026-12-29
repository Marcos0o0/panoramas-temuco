# Panoramas Temuco

Agenda pública y guía de paseos en Temuco, Chile. La portada muestra los eventos de hoy. En Dónde pasear se pueden consultar lugares permanentes. Las fichas tienen enlaces propios con el identificador en el fragmento de la URL.

## Capturas de las pruebas con datos de demostración

![Móvil con filtros de fin de semana, familia y gratuidad](public/agenda-390.png)

![Escritorio con el mismo resultado](public/agenda-1280.png)

## Desarrollo local

Instala Node 24, npm, Rust estable y las herramientas de compilación de C para SQLite. Ejecuta desde la raíz.

```sh
npm install
npm run build
cargo test
cargo run
```

Abre http://localhost:3000. Astro genera archivos estáticos y Axum sirve la web y la API GET /api/panoramas. La base se crea vacía. Para cargar la ficha revisada de la plaza Aníbal Pinto ejecuta cargo run -- data/temuco.json. Usa DB_PATH para elegir el archivo y PORT para el puerto. En Railway Hobby se puede montar un volumen en /data, configurar DB_PATH=/data/temuco.sqlite y ejecutar el binario con dist en el directorio de trabajo.

## Carga y revisión

Para probar con ejemplos, usa una base independiente. En PowerShell ejecuta lo siguiente.

```powershell
$env:DB_PATH = "demo.sqlite"
node tests/demo.mjs
cargo run -- data/demo.json
cargo run
```

Los datos de data/demo.json son ficticios. El generador ajusta las fechas a la semana actual. Para datos reales, prepara un archivo JSON siguiendo el mismo formato, revisa cada fuente y ejecuta cargo run -- ruta/al/archivo.json con la base de producción seleccionada.

El identificador se mantiene al corregir una ficha. La carga es atómica y detecta coincidencias por nombre, dirección y fecha/hora. Revisa manualmente variantes de nombres y direcciones. Las categorías y sectores se obtienen de los datos. Usa price null para precio desconocido y 0 para gratis. Usa sessions null para lugares permanentes y una entrada por función para eventos. Las horas son locales de Santiago. Si falta la hora de término, la función vence al finalizar el día. La agenda se actualiza al recargar.

## Fuentes y permisos

- [Municipalidad](https://www.temuco.cl/) publica noticias. Comprueba la fecha del evento en el anuncio.
- [Destino Temuco](https://destinotemuco.cl/atractivos-turisticos/?limit=1000) tiene un catálogo de atractivos para revisión manual.
- [Teatro Municipal](https://ww2.teatromunicipaltemuco.cl/) requiere verificar el acceso y la vigencia de las funciones.
- [Vamos al Cine](https://vamosalcine.tri.cl/cartelera/temuco/hoy/) muestra funciones por recinto y película. La consulta del 28 de diciembre de 2026 devolvió la cartelera del día anterior.

Quedan por confirmar los permisos de reutilización y la frecuencia de actualización. Una vez autorizado, crea la carpeta drafts y ejecuta npm run cine. El importador experimental exige la fecha local y guarda un borrador sin sobrescribir archivos. Revisa cada cartelera, verifica recinto, dirección, formato, duración y precio, reúne los horarios y prepara el JSON de carga. Para añadir otra fuente, sigue este flujo y prueba la extracción con una muestra autorizada.

## Pruebas y contribuciones

Con Chrome instalado, ejecuta npm run build y luego npm test. Las pruebas interceptan la API con ejemplos y generan capturas en public para dos anchos. Ejecuta también cargo test y npm run build. Envía cambios pequeños con instrucciones de verificación y referencias originales. Excluye bases, credenciales y datos personales.

Licencia MIT propuesta para el código, pendiente de aprobación. Los contenidos de terceros conservan sus derechos. Redacta descripciones propias y documenta autorización y atribución antes de incorporar fotos o textos ajenos.

Consulta [el plan](PLAN.md) para las próximas mejoras.
