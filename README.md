# 🍽️ Mozo Virtual · MAFC Restaurant

Chatbot de atención y pedidos para restaurantes. El cliente escanea un QR, conversa con el bot, hace su pedido y **la comanda llega en tiempo real a la pantalla de cocina**.

Proyecto para la sustentación: *"Análisis de la implementación de chatbots como herramienta de comunicación y atención al usuario"*, Universidad César Vallejo, Ingeniería de Sistemas.

**Desarrollado por MAFC SOFTWARE EIRL**

---

## Pantallas

| Ruta | Para qué sirve | Acceso |
|---|---|---|
| `/` | Menú con enlaces a todo | Público |
| `/mesa/4` | Chat del cliente (en el celular) | Público |
| `/feria` | QR gigante y métricas en vivo (proyector) | Público |
| `/cocina` | Comandas en tiempo real y alertas de atención | Contraseña |
| `/admin` | Carta, modo reglas y **Reiniciar demo** | Contraseña |

## Stack

Next.js 14 (App Router) · TypeScript estricto · Tailwind CSS · Supabase (PostgreSQL, RLS, Realtime Broadcast) · Vercel AI SDK (Gemini o Claude) · Zod · framer-motion · lucide-react · qrcode.react

---

## 1. Instalación en tu PC (VS Code)

Necesitas **Node.js 18.18 o superior** (recomendado: Node 20 LTS).

```bash
npm install
cp .env.example .env.local      # en Windows: copy .env.example .env.local
npm run dev
```

Abre http://localhost:3000

## 2. Base de datos (Supabase)

1. Crea un proyecto **nuevo** en https://supabase.com, solo para la demo.
2. Entra a **SQL Editor → New query**, pega todo el archivo `supabase/migrations/001_mozo_virtual.sql` y dale a **Run**.
   - Crea las tablas, la seguridad (RLS), la función `crear_pedido`, la vista de métricas, los avisos en tiempo real y la carta piurana (15 productos).
   - Puedes ejecutarlo dos veces sin problema: no duplica datos.
3. Entra a **Project Settings → API** y copia la URL, la `anon key` y la `service_role key` en `.env.local`.
4. Revisa **Realtime → Settings** y confirma que *"Allow public access"* esté **activado**. Las pantallas escuchan los canales públicos `cocina` y `feria`.

## 3. Variables de entorno

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave pública (solo se usa para Realtime) |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave secreta. **Solo en el servidor, nunca la compartas** |
| `AI_PROVIDER` | `google` o `anthropic` |
| `AI_MODEL` | Opcional. Por defecto `gemini-3.5-flash-lite` o `claude-haiku-4-5` |
| `GOOGLE_GENERATIVE_AI_API_KEY` | API key de Google AI Studio (tiene capa gratuita) |
| `ANTHROPIC_API_KEY` | API key de Anthropic (si usas Claude) |
| `ADMIN_PASSWORD` | Contraseña para `/cocina` y `/admin` |
| `NEXT_PUBLIC_APP_URL` | URL pública. El QR apunta aquí |
| `NEXT_PUBLIC_MESA_DEMO` | Mesa que abre el QR (por defecto 4) |

> **Sin API key de IA el sistema funciona igual**, en modo reglas.

## 4. Despliegue en Vercel

1. Sube el proyecto a GitHub.
2. En https://vercel.com → **Add New → Project** → importa el repositorio.
3. En **Environment Variables** pega todas las variables de arriba. En `NEXT_PUBLIC_APP_URL` pon la URL final, por ejemplo `https://mozo-virtual.vercel.app`.
4. **Deploy.** Si después cambias `NEXT_PUBLIC_APP_URL` o `NEXT_PUBLIC_MESA_DEMO`, vuelve a desplegar.

---

## Cómo funciona

### Chatbot con respaldo automático
- **IA con herramientas** (`buscar_productos`, `agregar_al_carrito`, `confirmar_pedido`, `derivar_a_humano`). La IA **no escribe en la base de datos**: solo decide. El servidor ejecuta el pedido después, así nunca se duplica un pedido aunque la IA falle a mitad de camino.
- Si la IA tarda **más de 6 segundos**, falla o no hay API key, responde el **motor por reglas** (`src/lib/reglas.ts`). Usa las mismas tarjetas y botones, así que el cliente casi no nota el cambio. Cada mensaje guarda si respondió `ia` o `reglas`.
- En `/admin` puedes **forzar el modo reglas** si el internet de la feria está lento.

### Seguridad
- RLS activado en todas las tablas. El público solo puede **leer la carta**.
- Toda escritura pasa por el servidor con la `service_role`.
- Los precios **siempre se recalculan en la base de datos** (función `crear_pedido`). Nunca se confía en el precio que mande el celular o la IA.
- Límite de 20 mensajes por minuto por conversación.
- `/cocina` y `/admin` protegidos con contraseña (cookie httpOnly).

### Tiempo real
Los triggers de la base de datos envían avisos por **Supabase Realtime Broadcast**. Las pantallas reciben el aviso y piden los datos al servidor. Además, **cada 5 segundos consultan por su cuenta** como respaldo: si el WebSocket se cae, la pantalla nunca se congela.

---

## ✅ Checklist pre-demo (el día de la feria)

- [ ] Llevar **hotspot propio** (datos móviles). No depender del wifi de la feria.
- [ ] Entrar a `/admin` → **Reiniciar demo** (deja el contador en 0 y la comanda #1).
- [ ] Abrir `/cocina` en la laptop → clic en **Activar sonido** (el navegador lo exige).
- [ ] Abrir `/feria` en el proyector (F11 para pantalla completa).
- [ ] Escanear el QR con tu propio celular y hacer **un pedido de prueba**. Luego reiniciar otra vez.
- [ ] Si la IA está lenta: `/admin` → activar **Modo reglas forzado**.
- [ ] Tener el **video de respaldo** grabado por si se cae todo.
- [ ] Subir el brillo del celular y desactivar notificaciones.

### Guion sugerido (90 segundos)
1. **Problema (15 s):** "En hora punta el mozo no se da abasto y el cliente espera para ser atendido."
2. **QR (10 s):** "Escanee este código, por favor" (al jurado).
3. **Conversación (40 s):** *"¿Qué platos tienen con pescado?"* → *"Quiero un ceviche y una chicha morada"* → *"Sí, confirmo"*.
4. **Wow (15 s):** la comanda aparece en cocina con sonido y las métricas se actualizan.
5. **Cierre (10 s):** *"Quiero hablar con una persona"* → alerta en cocina. "Atención 24/7, respuesta inmediata y derivación a humano cuando hace falta."

---

## Estructura

```
supabase/migrations/001_mozo_virtual.sql   ← tablas, RLS, RPC, vista, realtime y seed
src/
  app/
    mesa/[numero]/      chat del cliente
    cocina/             pantalla de cocina (KDS)
    feria/              pantalla para el proyector
    admin/              administración + login
    api/                chat, pedidos, conversación, métricas, cocina, admin
  components/           chat, cocina, feria, admin, ui
  lib/
    reglas.ts           motor por reglas (respaldo)
    ia.ts               IA con tool calling
    pedidos.ts          efectos en BD (crear pedido, derivar)
    catalogo.ts         carta con caché
    useTiempoReal.ts    Realtime + sondeo de respaldo
tailwind.config.ts      sistema de diseño "Norte Piurano"
```

## Fotos de los productos

La carta viene **sin fotos**. Cada plato se muestra con una ilustración de color y su emoji, para que no aparezcan imágenes rotas en plena demo. Para usar fotos reales, entra a `/admin` → ✏️ → pega la URL de la foto (por ejemplo, fotos de los platos de tu cliente).

## Comandos

```bash
npm run dev        # desarrollo
npm run build      # compilar para producción
npm run start      # correr la versión compilada
npm run typecheck  # revisar TypeScript
npm run lint       # revisar ESLint
```

---

© MAFC SOFTWARE EIRL · Piura, Perú
