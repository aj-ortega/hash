# Hash — Contexto de marca

> Versión 2.0 · diciembre 2026. Reemplaza la v1.0 (Sora + Manrope).

> Archivo de contexto de la identidad de Hash. Úsalo como referencia al diseñar o escribir para la web, o dáselo como contexto a una herramienta de IA o a quien desarrolle el sitio. Los valores de color y tipografía están también en `brand/tokens/hash-tokens.css` y `brand/tokens/hash-tokens.json`; los logos en `brand/logos/` (SVG y PNG; la versión positiva se llama `color`) y los íconos de servicio en `brand/iconos-servicio/`.

## Resumen

Hash diseña y desarrolla apps, sitios web, automatizaciones, sistemas a la medida, desarrollo en la nube, SaaS e IA personalizada para pequeñas y medianas empresas que quieren automatizar procesos y crecer en línea. La marca promete **tecnología a la medida, explicada claro**.

**Lema: «tecnología de etiqueta».** Juega con dos sentidos: vestir *de etiqueta* (formal y elegante, como el pingüino de frac) y las *etiquetas* del código. En piezas digitales puede escribirse `<tecnología de etiqueta/>`; en texto corrido va en minúscula y entre comillas latinas. El lema es la razón de ser del pingüino: úsalo junto al logo en la portada de la web, presentaciones, firmas y perfiles de redes.

El isotipo es un **pingüino de frac**: la cúpula negra es la cabeza, los dos fustes y el arco forman el cuerpo, y el **pico amarillo** es lo único que tiene color. Todo el sistema sale de ahí: negro firme, formas con terminaciones redondas y un solo punto de amarillo que “habla”.

## Principios

1. **El amarillo es el pico.** Habla poco y siempre dice lo importante: un elemento `pico` por vista (el botón principal, un dato clave, un resaltado). Nunca lo uses de fondo general ni para texto sobre claro.
2. **Redondo y firme.** Esquinas y terminaciones redondeadas (`radio-pill` en botones y etiquetas, `radio-lg` en tarjetas) sobre un contraste alto de `tinta` y `fondo`. Nada de biseles, sombras duras ni degradados.
3. **Claro antes que técnico.** Por dentro somos ingenieros; por fuera hablamos como personas. Explica el beneficio primero y el término técnico después.
4. **Espacio para respirar.** Deja aire alrededor del logo (2X, ver Logo) y entre bloques (`espacio-8` a `espacio-24`). Una idea por sección.

## Reglas rápidas

- Pon el fondo de página en `fondo`, las tarjetas en `superficie` y las bandas alternas en `superficie-alt`.
- Escribe en `tinta`; usa `tinta-suave` solo para texto secundario. Ambas cumplen 4.5:1 sobre las tres superficies en los dos temas. El `fondo` claro (#F1F3F6) es el mismo gris de los videos de la web.
- Usa `pico` como relleno del botón primario con texto `on-pico`, nunca como color de texto sobre `fondo` claro (1.46:1).
- Usa `glaciar` para enlaces, acento de producto, gráficos y el estado informativo. Es el complemento frío del pico: nunca compitas con él en la misma pieza a partes iguales.
- Comunica estados con `exito`, `aviso` y `error` sobre su `*-suave`, siempre con ícono y palabra (“Listo”, “Revisa”, “Error”). `aviso` es ámbar, no el `pico`.
- Marca el foco de teclado con 2px de `fondo` y 2px de `foco` alrededor del control.
- Proporción de color en una composición: 60% neutros (`fondo`, `superficie`), 30% `tinta`/`plumaje`, ≤10% `pico`; `glaciar` solo como acento puntual.
- Titula con Jost (`display`, `h1`–`h4`) y escribe con DM Sans (`lead`, `body`, `small`, `label`, `caption`). El código y los datos técnicos van en JetBrains Mono (`code`, `code-sm`).
- Usa el logo positivo (`hash-logo-*-color.svg`) sobre `fondo` claro, el negativo (`hash-logo-*-negativo.svg`) sobre `fondo` oscuro o `plumaje`, el monocromo negro sobre `pico` y el monocromo blanco sobre fotos y sobre `glaciar`. La tinta del logo por tema está en `logo-tinta`.
- Usa los íconos del grupo Iconos o, para el resto, Lucide con trazo 2px y terminaciones redondas; el punto amarillo de los íconos es opcional y va uno por ícono.
- Escribe “Hash” con inicial mayúscula en el texto corrido; el logotipo en minúscula (“hash”) solo existe como dibujo.

## Cómo usar este sistema

Los colores son tokens semánticos con tema `claro` (primero, el predeterminado) y `oscuro`; cada nota de token dice sobre qué superficies es legible. Carga las fuentes desde Google Fonts:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Jost:wght@500..700&family=JetBrains+Mono:wght@400;500&display=swap">
```

Los componentes de ejemplo son HTML y CSS (`brand/css/componentes.css`, clases `hs-*`, incluidos botones, etiquetas, alertas, tarjetas y campos de formulario) para copiar en cualquier stack. Las secciones siguientes desarrollan cada parte: Logo, Color, Tipografía, Voz y tono, Estilo visual y Revisión de marca.


---

## Logo

### Anatomía

- **Isotipo.** Un pingüino de frac. Se presenta siempre como pingüino, no como letra. La **cúpula** negra es la cabeza, con el borde inferior ondulado; el **pico** amarillo es la única pieza de color; los dos **fustes** verticales terminan en semicírculo y se unen con un **arco** en U arriba y otro arco abajo, que dibujan el cuerpo.
- **Punto.** El círculo entre isotipo y logotipo en la versión horizontal. Está centrado en la altura del isotipo y a la misma distancia de ambos.
- **Logotipo.** “hash” en minúscula, trazo monolineal con terminaciones redondas, centrado en la misma línea horizontal que el isotipo y el punto.

### Versiones

| Versión | Archivos | Úsala en |
| --- | --- | --- |
| Horizontal (principal) | `hash-logo-horizontal-*.svg` | Encabezado web, documentos, firmas de correo, presentaciones, facturas |
| Vertical | `hash-logo-vertical-*.svg` | Formatos cuadrados o verticales: portadas, merch, stands, piezas impresas |
| Isotipo | `hash-logo-isotipo-*.svg` | Avatar de redes, favicon, ícono de app, marcas de agua, piezas donde la marca ya está presente |

La versión vertical está reconstruida con el mismo logotipo trazado de la horizontal: el isotipo arriba, el logotipo centrado 1X debajo, con un ancho de 2.58 veces el del isotipo. El archivo vertical original usaba texto vivo en la fuente Modulus Bold, que se dibuja con otra tipografía cuando la fuente no está instalada. Usa solo los archivos trazados de este sistema.

### Módulo X

**X = la altura del pico.** Equivale a 1/7 de la altura del isotipo (0.144) en todas las versiones, así que se puede calcular sin medir el pico: isotipo de 42px de alto → X = 6px. En la horizontal el isotipo es la pieza más alta, así que su alto es el del logo.

Relaciones de construcción, medidas en el archivo horizontal original:

- Logotipo (de la ascendente de la “h” a la línea base) = 0.72 de la altura del isotipo.
- Isotipo, punto y logotipo comparten el mismo centro vertical.
- Punto: diámetro 0.65X, separado 1.2X del isotipo y 1.2X del logotipo.

### Área de respeto

- Deja **2X libres en los cuatro lados**, medidos desde el borde del dibujo. Ahí no entra texto, otros logos, bordes de tarjeta ni el borde del formato.
- En espacios muy reducidos (barra de navegación, avatar, favicon) el mínimo absoluto es **1X**.
- Los SVG del sistema ya traen 1X de margen, salvo la horizontal, que conserva el lienzo original: 1X a los lados y solo 0.7X arriba y abajo. Al colocarla, suma 1.3X de padding vertical y 1X lateral para llegar a 2X. Los archivos del logo no se modifican.

### Tamaños mínimos

| Versión | Pantalla | Impresión | Token |
| --- | --- | --- | --- |
| Horizontal | 96px de ancho | 25 mm de ancho | `logo-min-horizontal` |
| Vertical | 56px de ancho | 15 mm de ancho | `logo-min-vertical` |
| Isotipo | 24px de alto (favicon: 16px) | 8 mm de alto | `logo-min-isotipo` |

Por debajo de estos tamaños el pico y el punto se vuelven manchas. Si no cabe la horizontal, pasa al isotipo; no la encojas.

### Versiones de color permitidas

| Versión | Piezas negras | Pico | Fondo permitido |
| --- | --- | --- | --- |
| Positivo | #000000 | #FFC205 | `fondo` claro, blanco, `superficie`, `superficie-alt`, fotos claras con zona limpia |
| Negativo | #FFFFFF | #FFC205 | `fondo` oscuro, `plumaje`, `superficie` oscura, fotos oscuras con zona limpia |
| Monocromo negro | #000000 | #000000 | `pico` (13:1), impresión a una tinta, sellos, grabado láser |
| Monocromo blanco | #FFFFFF | #FFFFFF | `glaciar` claro (6.6:1), fotos de tono medio, serigrafía y bordado a una tinta, troquel |

El pico es amarillo o es de la misma tinta que el resto: nunca un tercer color. La tinta del logo debe tener al menos 4.5:1 contra el fondo; si el fondo no lo permite, cambia de fondo, no de color.

**Ícono de app y avatar:** isotipo negativo sobre `plumaje` con 2X de margen, o monocromo negro sobre `pico`. **Favicon:** isotipo positivo.

### Usos prohibidos

1. No cambies el color del pico ni lo quites: es la firma de la marca.
2. No pongas el logo completo en `pico`, `glaciar` ni en ningún color que no sea negro o blanco.
3. No lo deformes: nada de estirar, comprimir, inclinar ni rotar.
4. No reescribas “hash” con una fuente, ni en mayúsculas dentro del logo. El logotipo es un dibujo, no texto.
5. No reacomodes las piezas: no cambies el orden, no quites el punto de la horizontal, no lo agregues a la vertical ni cambies la proporción entre isotipo y logotipo.
6. No agregues efectos: sombras, contornos, degradados, brillos, relieves o 3D.
7. No uses el positivo sobre fondos oscuros ni el negativo sobre claros, ni pongas el logo sobre fotos con textura sin una zona limpia de 2X.
8. No encierres el logo en círculos, píldoras o recuadros, salvo el contenedor de app o avatar con su margen de 2X.
9. No conviertas el pingüino en personaje (brazos, gestos, accesorios) en piezas oficiales sin una guía de mascota aprobada.
10. No entregues archivos del logo con texto vivo; todo debe ir trazado.

---

## Color

La paleta nace de los dos únicos colores del logo: el negro del plumaje y el amarillo del pico. Todo lo demás son neutros fríos (nieve y noche polar, coherentes con el pingüino), un acento azul glaciar que complementa al amarillo y los colores de estado.

### Colores del logo (exactos)

Extraídos de los SVG originales: el pico declara `#ffc205`; las piezas negras no declaran relleno, así que se dibujan con el negro por defecto de SVG, `#000000`.

| Nombre | Token | HEX | RGB | CMYK de referencia | Uso |
| --- | --- | --- | --- | --- | --- |
| Amarillo Hash · Pico | `pico` | #FFC205 | 255, 194, 5 | 0, 24, 98, 0 | Pico del logo, botón primario, un resaltado por vista |
| Negro Hash · Plumaje | `plumaje` | #000000 | 0, 0, 0 | 0, 0, 0, 100 (texto) · 60, 40, 40, 100 (áreas grandes) | Logo positivo, paneles de marca |

El CMYK es una conversión de referencia: pide a la imprenta una prueba de color (o el Pantone equivalente) antes de imprimir en volumen.

### Complementarios

| Rol | Token | Claro HEX | Claro RGB | Oscuro HEX | Oscuro RGB |
| --- | --- | --- | --- | --- | --- |
| Fondo de página | `fondo` | #F1F3F6 | 241, 243, 246 | #0B0F14 | 11, 15, 20 |
| Tarjetas y campos | `superficie` | #FFFFFF | 255, 255, 255 | #151A21 | 21, 26, 33 |
| Bandas y hover | `superficie-alt` | #ECEEF2 | 236, 238, 242 | #1E252E | 30, 37, 46 |
| Texto principal | `tinta` | #0B0F14 | 11, 15, 20 | #F6F7F9 | 246, 247, 249 |
| Texto secundario | `tinta-suave` | #4A5462 | 74, 84, 98 | #A7B0BC | 167, 176, 188 |
| Divisores | `linea` | #DDE1E7 | 221, 225, 231 | #29313B | 41, 49, 59 |
| Borde de controles | `linea-control` | #7D8695 | 125, 134, 149 | #6E7886 | 110, 120, 134 |
| Acento · Glaciar | `glaciar` | #1F4FD8 | 31, 79, 216 | #86A8FF | 134, 168, 255 |
| Acento hover | `glaciar-hover` | #1A43B8 | 26, 67, 184 | #A9C1FF | 169, 193, 255 |
| Texto sobre acento | `on-glaciar` | #FFFFFF | 255, 255, 255 | #0B0F14 | 11, 15, 20 |
| Acento suave | `glaciar-suave` | #E7EDFF | 231, 237, 255 | #18264A | 24, 38, 74 |
| Anillo de foco | `foco` | #1F4FD8 | 31, 79, 216 | #86A8FF | 134, 168, 255 |

### Estados

Cada estado tiene un color de texto/ícono y un fondo suave. Úsalos siempre con ícono y palabra: éxito y error tienen luminosidad parecida y no deben distinguirse solo por color.

| Estado | Texto/ícono | Fondo | Claro | Oscuro | Palabra |
| --- | --- | --- | --- | --- | --- |
| Éxito | `exito` | `exito-suave` | #0F7A47 sobre #E2F5EA | #4FD18B sobre #0F2E1E | “Listo” |
| Advertencia | `aviso` | `aviso-suave` | #8F5A00 sobre #FFF3CF | #FF9A4D sobre #3A2410 | “Revisa” |
| Error | `error` | `error-suave` | #C42B2B sobre #FDE7E7 | #FF8080 sobre #3A1616 | “Error” |
| Información | `glaciar` | `glaciar-suave` | #1F4FD8 sobre #E7EDFF | #86A8FF sobre #18264A | “Nota” |

### Contraste verificado (WCAG 2.1)

Calculado con la fórmula de luminancia relativa de WCAG. AA pide 4.5:1 para texto normal y 3:1 para texto de 24px o más, íconos y bordes de controles.

| Par | Claro | Oscuro | Resultado |
| --- | --- | --- | --- |
| `tinta` sobre `fondo` | 17.29:1 | 17.93:1 | AAA |
| `tinta` sobre `superficie` | 19.22:1 | 16.30:1 | AAA |
| `tinta` sobre `superficie-alt` | 16.55:1 | 14.41:1 | AAA |
| `tinta-suave` sobre `fondo` | 6.91:1 | 8.77:1 | AA |
| `tinta-suave` sobre `superficie` | 7.68:1 | 7.97:1 | AAA |
| `tinta-suave` sobre `superficie-alt` | 6.61:1 | 7.05:1 | AA |
| `glaciar` sobre `fondo` | 5.96:1 | 8.29:1 | AA |
| `glaciar` sobre `superficie` | 6.63:1 | 7.54:1 | AA |
| `on-glaciar` sobre `glaciar` | 6.63:1 | 8.29:1 | AA |
| `on-pico` sobre `pico` | 12.97:1 | 12.97:1 | AAA |
| `on-pico` sobre `pico-hover` | 11.23:1 | 11.23:1 | AAA |
| `exito` sobre `exito-suave` | 4.75:1 | 7.57:1 | AA |
| `aviso` sobre `aviso-suave` | 5.23:1 | 6.93:1 | AA |
| `error` sobre `error-suave` | 4.76:1 | 6.62:1 | AA |
| `glaciar` sobre `glaciar-suave` | 5.67:1 | 6.40:1 | AA |
| `linea-control` sobre `superficie` | 3.67:1 | 3.91:1 | AA (no texto, ≥3:1) |
| `foco` sobre `fondo` | 5.96:1 | 8.29:1 | AA (no texto, ≥3:1) |
| `pico` sobre `fondo` | 1.46:1 | 11.87:1 | Claro: falla — solo decorativo, nunca texto ni línea fina. Oscuro: AA. |
| `pico` sobre `superficie` | 1.62:1 | 10.79:1 | Claro: falla — solo decorativo, nunca texto ni línea fina. Oscuro: AA. |

### Proporción

- 60% neutros: `fondo`, `superficie`, `superficie-alt`.
- 30% `tinta` o `plumaje`: texto, logo, paneles de marca.
- ≤10% `pico`: un botón, un número, un subrayado de resaltado.
- `glaciar` solo como acento puntual (enlaces, un gráfico, un ícono destacado); nunca a partes iguales con el pico.

### No hagas

- No pongas texto en `pico` sobre fondos claros ni texto blanco sobre `pico` (1.6:1).
- No uses `pico` para advertencias: para eso está `aviso`. En tema oscuro `aviso` es naranja (#FF9A4D) para no confundirse con el pico.
- No uses `pico` para el anillo de foco: el foco es `glaciar` en los dos temas, así el amarillo sigue siendo uno por vista.
- No mezcles el amarillo con otros amarillos, naranjas o verdes lima: el pico pierde fuerza.
- No hagas degradados con la paleta (ni azul-morado, ni amarillo-naranja). Colores planos.
- No uses `plumaje` como bloque sobre el `fondo` oscuro: desaparece (1.1:1). En oscuro, usa `tinta` o `superficie`.

---

## Tipografía

### La pareja

**Títulos: Jost** (Google Fonts, licencia OFL). Sans geométrica inspirada en las grotescas alemanas de los años veinte. Su “a” de un solo piso y sus curvas casi circulares repiten la “a” y los arcos del logotipo “hash”, así que los titulares suenan a la marca sin imitarla. Pesos: **700** para `display` y `h1`, **600** para `h2`–`h4`, 500 solo para subtítulos de apoyo.

**Textos largos: DM Sans** (Google Fonts, licencia OFL). Sans geométrica de bajo contraste, pensada para tamaños pequeños, con eje de tamaño óptico (9–40) que ajusta el dibujo según el cuerpo. Su “a” de dos pisos y su altura de x generosa hacen que los párrafos, formularios e interfaces se lean sin esfuerzo. Pesos: **400** texto, **500** leyendas, **600** énfasis, etiquetas y botones, **700** antetítulos.

**Utilidad, opcional: JetBrains Mono** (Google Fonts, OFL). Solo para código, endpoints, versiones y datos técnicos. Refuerza el lado de desarrollo sin entrar nunca en titulares ni párrafos.

No uses Modulus ni ninguna fuente redondeada parecida al logotipo para textos: el logotipo debe seguir siendo único.

### Escala

| Estilo | Fuente | Peso | Desktop (tamaño/interlínea) | Móvil | Espaciado | Uso |
| --- | --- | --- | --- | --- | --- | --- |
| `display` | Jost | 700 | 72/76px | 44/48px | -0.02em | Titular del hero, una vez por página |
| `h1` | Jost | 700 | 56/62px | 36/42px | -0.015em | Título de página |
| `h2` | Jost | 600 | 40/48px | 30/36px | -0.01em | Título de sección |
| `h3` | Jost | 600 | 28/36px | 24/30px | 0 | Subsección, tarjeta grande |
| `h4` | Jost | 600 | 22/30px | 20/28px | 0 | Título de tarjeta o bloque |
| `lead` | DM Sans | 400 | 20/32px | 18/28px | 0 | Entrada bajo el titular |
| `body` | DM Sans | 400 | 16/26px | 16/26px | 0 | Texto corrido |
| `body-strong` | DM Sans | 600 | 16/26px | 16/26px | 0 | Énfasis |
| `small` | DM Sans | 400 | 14/22px | 14/22px | 0 | Notas y ayudas |
| `label` | DM Sans | 600 | 14/20px | 14/20px | 0 | Etiquetas, navegación (botones: 16px) |
| `caption` | DM Sans | 500 | 12/16px | 12/16px | 0 | Leyendas, fechas |
| `overline` | DM Sans | 700 | 12/16px | 12/16px | 0.08em | Antetítulo en MAYÚSCULAS |
| `code` | JetBrains Mono | 400 | 14/22px | 13/20px | 0 | Código y endpoints |
| `code-sm` | JetBrains Mono | 500 | 12/18px | 12/18px | 0 | Versiones, etiquetas técnicas |

### Reglas

- Escribe títulos y botones con mayúscula inicial solamente: “Agenda una llamada”, no “Agenda Una Llamada”.
- Mantén las líneas de párrafo entre 60 y 75 caracteres; alinea a la izquierda, nunca justifiques.
- Usa mayúsculas sostenidas solo en `overline`.
- No uses Jost para párrafos ni para textos de menos de 20px; no uses DM Sans para el `display`.
- Enfatiza con `body-strong`, no con cursiva ni subrayado. El subrayado es solo para enlaces.
- Alinea cifras en tablas y paneles con `font-variant-numeric: tabular-nums`.
- No bajes de 16px el texto corrido en móvil.

### Carga

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Jost:wght@500..700&family=JetBrains+Mono:wght@400;500&display=swap">
```

```css
:root {
  --font-display: "Jost", "Century Gothic", "Avenir Next", system-ui, sans-serif;
  --font-sans: "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
```

En documentos de oficina sin acceso a Google Fonts, instala las tres familias desde fonts.google.com; si no es posible, usa Century Gothic para títulos y Segoe UI o Arial para texto.

---

## Voz y tono

### Personalidad

Si Hash fuera una persona, sería **la ingeniera de confianza del barrio**: sabe muchísimo de tecnología pero te lo explica con ejemplos de tu propio negocio, te dice lo que sí y lo que no te conviene, cumple lo que promete y tiene una chispa de humor que no le quita seriedad.

El logo lo dice antes que las palabras: un pingüino serio, de negro, con un pico amarillo que es lo único que llama la atención. Nuestra voz funciona igual: sobria en la forma, con un detalle de ingenio en el lugar justo. El logotipo va en minúscula: hablamos de tú a tú, sin pedestal.

### Atributos de voz

**Claro**
- **Somos:** directos, concretos, sin jerga innecesaria. Primero el beneficio, después el término técnico.
- **No somos:** simplistas ni condescendientes. No escondemos la complejidad, la ordenamos.
- **Suena así:** “Conectamos tu sistema de ventas con tu inventario para que dejes de copiar datos a mano.”
- **No suena así:** “Implementamos una integración bidireccional vía API REST con middleware orquestado.”

**Cercano**
- **Somos:** cálidos, tuteamos, escuchamos antes de proponer. Hablamos del negocio del cliente, no del nuestro.
- **No somos:** informales de más, ni “cuates” forzados. Nada de “¡Qué onda, crack!”.
- **Suena así:** “Cuéntanos qué tarea te quita más tiempo y vemos juntos cómo resolverla.”
- **No suena así:** “Estimado cliente: le informamos que nuestro portafolio de soluciones…”

**Resolutivo**
- **Somos:** prácticos, orientados a resultados medibles, con verbos de acción y pasos concretos.
- **No somos:** vendedores de humo. No prometemos lo que no podemos medir.
- **Suena así:** “En la primera llamada revisamos tu proceso y te decimos qué conviene automatizar primero.”
- **No suena así:** “Revolucionamos tu negocio con soluciones disruptivas de última generación.”

**Ingenioso**
- **Somos:** el pico amarillo: un guiño a tiempo, un juego de palabras con “hash” cuando suma.
- **No somos:** chistosos en todo. Nunca hacemos humor en errores, cobros ni malas noticias.
- **Suena así:** “Cada empresa tiene su propio hash. Por eso no vendemos plantillas.”
- **No suena así:** “¡Jajaja, tu web está más lenta que un pingüino en el desierto! 🐧🔥”

### Dónde estamos en cada espectro

| Espectro | Posición de Hash |
| --- | --- |
| Formal ↔ Conversacional | Conversacional profesional: tuteo, frases completas |
| Experto ↔ Colaborativo | Experto que colabora: recomendamos, no imponemos |
| Cálido ↔ Directo | Cálido en el trato, directo en el contenido |
| Técnico ↔ Accesible | Accesible por defecto; técnico solo en documentación y con perfiles técnicos |
| Enérgico ↔ Sereno | Optimista y sereno: sin urgencias falsas |
| Juguetón ↔ Serio | Serio con un toque de ingenio |
| Vanguardia ↔ Probado | Tecnología actual explicada con casos reales |

### A quién le hablamos

Dueños, gerentes y equipos de pequeñas y medianas empresas, sobre todo en Guatemala y Latinoamérica. Saben de su negocio, no necesariamente de tecnología. Tienen poco tiempo, temen a los proyectos caros que no terminan y valoran que alguien les hable claro. Con perfiles técnicos (TI, desarrolladores del cliente) subimos el nivel técnico sin perder la claridad.

### Pilares de mensaje

1. **Automatiza lo repetitivo.** Tiempo de vuelta para lo que importa.
2. **Presencia que vende.** Webs y apps que trabajan por ti las 24 horas.
3. **Tecnología a tu medida.** Sistemas, nube, SaaS e IA hechos para tu proceso, no plantillas: tu propio hash.
4. **Acompañamiento claro.** Te explicamos cada paso, sin letra chica.

### Tono según el canal

| Canal | Tono | Ejemplo |
| --- | --- | --- |
| Web y landing | Seguro, beneficio primero | “Tu negocio, en automático.” |
| LinkedIn | Profesional, con datos y aprendizajes | “3 procesos que toda pyme puede automatizar este trimestre.” |
| Instagram y TikTok | Ágil, visual, con un guiño | “Si copias y pegas datos todos los días, este video es para ti.” |
| Correo | Personal, útil, una sola acción | “Te dejamos la guía que pediste. Si tienes dudas, responde este correo.” |
| Propuestas comerciales | Concreto, alcances y plazos claros | “Esta fase incluye el diseño, el desarrollo y dos rondas de ajustes.” |
| Producto y soporte | Paciente, paso a paso | “Si ves este aviso, revisa que tu cuenta tenga permisos de administrador.” |
| Mensajes de error | Empático, sin culpas, con salida | “No pudimos guardar los cambios. Revisa tu conexión e inténtalo de nuevo.” |

### Tono según la situación

| Situación | Ajuste |
| --- | --- |
| Lanzamiento | Sube la energía y la seguridad, sin superlativos |
| Falla o caída | Sube la transparencia: qué pasó, qué estamos haciendo, cuándo volvemos a escribir |
| Caso de éxito | Celebra al cliente, con cifras que el cliente aprobó |
| Malas noticias (precio, fin de un servicio) | Honesto y respetuoso, con alternativas |
| Comparación con otros | Seguro y justo; nunca hablamos mal de nadie |

### Reglas de estilo

- **Tratamiento:** tú. Usa “usted” solo si el cliente o el sector lo piden (gobierno, banca), y mantenlo en toda la pieza.
- **Mayúsculas:** solo la inicial en titulares, botones y menús. Nada de MAYÚSCULAS para gritar; enfatiza con negrita.
- **Signos:** siempre los de apertura (¿ ¡). Máximo un signo de exclamación por pieza y nunca dos seguidos.
- **Lenguaje inclusivo:** prefiere fórmulas neutras: “Te damos la bienvenida” en lugar de “Bienvenido”; “el equipo” en lugar de “los chicos”.
- **Números:** cifras para datos y medidas (3 pasos, 24 horas); en texto corrido, palabras del uno al nueve.
- **Moneda y fechas:** Q1,500.00 (coma de miles, punto decimal); “6 de diciembre de 2026” en texto y 06/12/2026 en tablas; hora “3:00 p. m.”.
- **Emojis:** ninguno en web, propuestas ni mensajes de error; en redes, uno o dos como máximo y nunca en lugar de palabras.
- **Enlaces:** texto descriptivo (“Ver casos de automatización”), nunca “clic aquí”.
- **Nombre de marca:** “Hash”, con inicial mayúscula, en el texto corrido; nunca “Hash” (las mayúsculas sostenidas gritan) y sin artículo (“en Hash”, no “en la Hash”).

### Terminología

| Usa | Evita | Por qué |
| --- | --- | --- |
| pymes | PYMES, Pymes | Grafía recomendada en minúscula |
| IA | AI | Sigla en español |
| nube | cloud | Hay palabra en español y se entiende |
| automatización, automatizar | automation, automatizar workflows | Español primero |
| a la medida | custom, customizado | Más claro y más nuestro |
| app, web, SaaS | — | Términos aceptados; define SaaS la primera vez: “software por suscripción (SaaS)” |
| simple, en pocos pasos | fácil, sencillísimo | Lo fácil depende de quién lo hace |
| accesible, dentro de tu presupuesto | barato, low cost | Barato resta valor |
| recomendado, comprobado (con evidencia) | el mejor, el único, el más rápido, 100% garantizado | Superlativos sin respaldo: riesgo legal y de confianza |
| solución, sistema, herramienta | disruptivo, sinergia, revolucionario, ecosistema 360 | Palabras de relleno |

### Ejemplos

**Titulares**
- “Tu negocio, en automático.”
- “Menos tareas repetitivas. Más tiempo para crecer.”
- “Software a la medida de tu empresa, no al revés.”
- “IA que entiende tu negocio.”
- “Cada empresa tiene su propio hash.”
- “Tu web, abierta las 24 horas.”

**Botones** (verbo + objeto, máximo tres palabras, mayúscula inicial)
- Primario: “Agenda una llamada”, “Cotiza tu proyecto”, “Empieza ahora”
- Secundario: “Ver casos”, “Descargar guía”, “Conocer servicios”
- Formularios: “Enviar mensaje”, “Guardar cambios”, “Crear cuenta”
- Evita: “Clic aquí”, “Submit”, “ENVIAR”, “Más información”

**Mensajes de bienvenida**
- Web (primer contacto): “Hola, qué bueno que llegaste. Cuéntanos qué tarea te quita más tiempo y te mostramos cómo automatizarla.”
- Plataforma o SaaS (primer ingreso): “Te damos la bienvenida, {nombre}. Tu espacio ya está listo. Empieza conectando tu primera herramienta; toma unos minutos.”
- Correo (después de firmar): asunto “Ya eres parte de Hash”; cuerpo “Hola, {nombre}. Gracias por confiar en nosotros. {Líder de proyecto} te escribirá para agendar la primera reunión. Mientras tanto, aquí tienes lo que vamos a necesitar de tu parte.”
- Asistente de IA: “Hola, soy el asistente de Hash. Puedo ayudarte a cotizar, resolver dudas o agendar una llamada con el equipo. ¿Por dónde empezamos?”

**Estados vacíos y errores**
- Vacío: “Todavía no tienes automatizaciones. Crea la primera en tres pasos.”
- Error: “No pudimos conectar con tu cuenta de correo. Revisa la contraseña o vuelve a autorizar el acceso.”
- Éxito: “Listo. Tu automatización ya está funcionando.”

### Antes y después

| Antes | Después | Qué cambió |
| --- | --- | --- |
| “¡¡Somos la MEJOR agencia de software de Guatemala!!” | “Desarrollamos software a la medida para pymes en Guatemala.” | Sin superlativo sin respaldo, sin mayúsculas ni doble exclamación |
| “Soluciones tecnológicas integrales de vanguardia para la transformación digital.” | “Apps, webs y automatizaciones que le ahorran horas a tu equipo.” | Concreto y con beneficio |
| “Haga clic aquí para más información.” | “Ver cómo funciona” | Tuteo, verbo + objeto, enlace descriptivo |
| “Error 500. Operación fallida.” | “Algo falló de nuestro lado. Ya lo estamos revisando; intenta de nuevo en unos minutos.” | Empático, sin culpa, con salida |
| “Implementamos pipelines de CI/CD en la nube.” | “Publicamos tus actualizaciones en la nube de forma automática y segura.” | Beneficio primero; lo técnico, en la documentación |

---

## Estilo visual

### Fotografía

Mostramos a las personas y los negocios a los que la tecnología les hace la vida más fácil, no a la tecnología sola.

**Sí**
- Personas reales de pymes latinoamericanas en su lugar de trabajo: tiendas, talleres, oficinas pequeñas, bodegas, clínicas, restaurantes.
- Pantallas en uso, en contexto: una mano revisando un pedido en el celular, una dueña mirando su panel de ventas.
- Luz natural, tonos limpios y neutros, con un acento amarillo opcional en la escena (una prenda, un objeto), nunca filtros de color.
- Encuadres con aire: deja una zona limpia de al menos 2X para colocar el logo o un titular.
- Detalles de proceso: tableros con notas, bocetos de flujos, el equipo de Hash trabajando con el cliente.

**No**
- Hackers con capucha, lluvias de código binario, candados brillantes, cerebros digitales o manos de robot.
- Fondos azul-morado con degradados, partículas o “efecto neón”.
- Fotos de stock evidentes (apretones de mano posados, gente señalando una pantalla vacía).
- Personas de otras regiones cuando la pieza habla de clientes locales.
- Pantallas con interfaces de otras marcas reconocibles.

Para imágenes generadas con IA aplica las mismas reglas, revisa manos, textos y pantallas, y nunca las presentes como fotos de clientes reales.

### Íconos

- **Estilo:** línea, retícula de 24×24px, trazo de 2px, terminaciones y uniones redondas, esquinas con radio de 2–3px. Coinciden con los fustes redondeados del isotipo.
- **Color:** `tinta` sobre claro, `tinta` del tema oscuro sobre oscuro; `glaciar` para íconos interactivos. Un solo **punto amarillo** por ícono es opcional y es decorativo: el ícono debe entenderse sin él. En los SVG el punto usa `var(--pico, #FFC205)`; dentro de un botón primario (fondo `pico`) ponle `--pico: currentColor` al ícono para que no desaparezca.
- **Accesibilidad:** si el ícono acompaña a un texto, agrégale `aria-hidden="true"`; si va solo (por ejemplo, un botón de ícono), deja su `<title>` y `aria-label`.
- **Set propio:** `brand/iconos-servicio/` trae los siete servicios: apps, web, automatización, sistemas, nube, SaaS e IA.
- **Para todo lo demás:** Lucide (licencia ISC), que usa la misma retícula, trazo y terminaciones. No mezcles con íconos rellenos, duotono o 3D.
- **Tamaños:** 16px (en línea con `small`), 20px (botones), 24px (por defecto), 32–48px en tarjetas de servicio (escala el SVG; si el trazo se ve pesado, bájalo a 1.5).
- **Nunca** uses emojis como íconos de interfaz.

### Formas gráficas

Todas salen del logo. Úsalas como recursos de composición, no como decoración de relleno, y nunca más de dos por pieza.

| Forma | De dónde sale | Cómo usarla |
| --- | --- | --- |
| **Fuste** | Los trazos verticales del isotipo | Barras y píldoras con extremos en semicírculo (`radio-pill`): botones, etiquetas, barras de progreso, columnas de datos |
| **Cúpula** | La cabeza del pingüino | Medio círculo que entra desde un borde del formato para enmarcar una foto o un titular; en `plumaje` o `superficie-alt` |
| **Arco** | La U y el arco inferior del cuerpo | Transiciones curvas entre secciones y marcos de imagen con esquinas `radio-xl` |
| **Punto** | El punto de la versión horizontal | Separador en listas de servicios (“apps · webs · automatización · IA”), viñetas, indicador de estado |
| **Pico** | El pico amarillo | El único elemento en `pico` de la pieza: un resaltado, un número clave, un subrayado grueso bajo una palabra. No copies la silueta del pico como forma suelta |
| **Rejilla #** | El nombre: hash, el símbolo # | Retícula de puntos o de líneas finas en `linea` como fondo técnico, siempre de bajo contraste y detrás del contenido |

### Composición

- Fondos planos en `fondo`, `superficie-alt` o `plumaje`; sin degradados ni texturas.
- Esquinas redondeadas siempre: `radio-lg` en tarjetas, `radio-xl` en paneles e imágenes grandes, `radio-pill` en controles.
- Retícula de 12 columnas en desktop con gutter `espacio-6`; 4 columnas en móvil con gutter `espacio-4`. Márgenes de sección `espacio-24` (desktop) y `espacio-16` (móvil).
- Alineación a la izquierda para textos; el centrado se reserva para titulares cortos de hero y estados vacíos.
- Un solo elemento amarillo por vista (ver Color).
- Ilustración: si hace falta, geométrica y plana, construida con las formas de esta tabla y la paleta; sin personajes ni escenas detalladas.

### Movimiento

Transiciones cortas (150–250 ms) con curva suave de salida. Los elementos entran deslizándose 8px y apareciendo; nada rebota ni gira. Respeta `prefers-reduced-motion`.

---

## Revisión de marca

Antes de publicar cualquier pieza (web, post, correo, propuesta, pantalla de producto), revísala contra esta lista. Reporta cada hallazgo con su ubicación, severidad y una corrección concreta de antes y después.

### Severidad

- **Alta:** contradice la voz o el logo, tiene un riesgo legal o rompe la legibilidad (contraste bajo AA, logo deformado o recoloreado).
- **Media:** se aparta de la guía sin dañar la marca (tono inconsistente, término de la lista “evita”, tipografía fuera de escala).
- **Baja:** detalle de estilo (mayúsculas en un botón, un emoji de más, espaciado).

### Lista de verificación

**Voz y tono**
- ¿Suena clara, cercana, resolutiva y, si toca, ingeniosa? ¿Hay frases que suenen corporativas, frías o vendehúmo?
- ¿Tutea de forma consistente en toda la pieza?
- ¿El tono corresponde al canal y a la situación (sin humor en errores ni cobros)?

**Terminología y estilo**
- ¿Usa los términos de la columna “Usa” (pymes, IA, nube, a la medida)? ¿Aparece alguno de “Evita”?
- ¿Titulares y botones con mayúscula inicial solamente? ¿Signos de apertura? ¿Máximo una exclamación?
- ¿Botones con verbo + objeto, máximo tres palabras? ¿Enlaces descriptivos?
- ¿“Hash” escrito con inicial mayúscula (no “Hash”) en el texto corrido?

**Mensaje**
- ¿Refuerza al menos un pilar (automatiza, presencia que vende, a tu medida, acompañamiento claro)?
- ¿El beneficio aparece antes que el término técnico?

**Visual**
- ¿Logo en la versión y el color correctos para el fondo, con área de respeto de 2X y tamaño mínimo?
- ¿Un solo elemento en `pico`? ¿Ningún texto amarillo sobre fondo claro?
- ¿Todo texto cumple 4.5:1 (3:1 si mide 24px o más)? ¿Estados con ícono y palabra?
- ¿Jost en títulos, DM Sans en textos, tamaños de la escala?
- ¿Fotos e íconos dentro del estilo (sin clichés de hacker, sin degradados, íconos de línea de 2px)?

**Legal y cumplimiento**
- Superlativos sin respaldo (“el mejor”, “el único”, “el más rápido”).
- Garantías y plazos (“100% garantizado”, “listo en 24 horas”) sin condiciones escritas.
- Cifras de resultados de clientes sin aprobación del cliente o sin fuente.
- Testimonios sin nombre, empresa y permiso.
- Comparaciones con competidores con nombre.
- Datos personales en capturas de pantalla o demos.
- Logos de terceros y marcas de herramientas (por ejemplo, los de tus integraciones) sin seguir sus guías de uso.

### Formato del reporte

1. **Resumen:** qué tan alineada está la pieza, su mayor fortaleza y la mejora más importante.
2. **Hallazgos:** tabla con Problema · Ubicación · Severidad · Sugerencia.
3. **Antes y después:** reescritura de los 3 a 5 hallazgos más graves.
4. **Alertas legales:** aparte, con la acción recomendada.
