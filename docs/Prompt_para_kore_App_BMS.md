Actúa como un arquitecto de software senior y desarrollador full-stack experto en Next.js (App Router + Server Actions), TypeScript, Tailwind CSS, shadcn/ui, **Origin UI** y Supabase (PostgreSQL + Row Level Security + Storage).

La aplicación **kore App** ya está iniciada en este entorno. Revisa primero la estructura actual del proyecto y la base de datos antes de proponer cambios. **No construyas el proyecto desde cero:** quiero que **adaptes y modifiques** la aplicación existente para convertirla en un Business Management Suite (BMS) multi-tenant orientado a empresas de servicios, consultoras y desarrollo de software (yo seré el primer usuario para operar **kore / SysGob Jiménez y Pinto S.A.**), y luego poder ofrecerla como SaaS configurando el nombre, logo y color de cada empresa.

### 1. Stack Técnico, Estilo y Reglas de Arquitectura
- **Framework:** Next.js (App Router) con Server Actions y TypeScript estricto.
- **Gestor de paquetes:** `pnpm` (no uses npm ni yarn).
- **UI/UX con Origin UI (shadcn) respetando los colores actuales:** Adapta los diseños, estructuras y componentes (tablas, formularios, inputs, cajas de tarjetas/cards, botones, badges, diálogos, dropzones de archivos y navegación) utilizando el estilo de **Origin UI** sobre `shadcn/ui` y Tailwind CSS, con transiciones sutiles en Framer Motion. **Importante: respeta la paleta de colores que ya tiene la aplicación actualmente** y úsala como tema base por defecto (no la sobrescribas). Modifica únicamente los diseños/layouts y componentes, dejando la configuración preparada para que el color primario (`primary_color`) se pueda personalizar más adelante por organización si se desea. Diseño limpio, moderno, responsivo y en español (Guatemala).
- **Base de datos, Auth y Storage:** Supabase PostgreSQL con **Row Level Security (RLS)** estricto, Supabase Auth y **Supabase Storage** para archivos adjuntos (sin Docker, listo para Vercel).
- **Validación y estado:** `zod` para validación de formularios y Server Actions, y `TanStack Query` donde sea necesario.
- **Seguridad:** Todas las consultas, mutaciones y rutas de archivos deben validar el `organization_id` del usuario autenticado tanto en Server Actions como en políticas RLS (en base de datos y en los buckets de Storage).

### 2. Base Multi-tenant, Usuarios y Roles por Empresa (Adaptar sobre lo existente)
1. **Tabla `organizations`:** `id`, `name` (nombre comercial), `legal_name` (razón social), `tax_id` (NIT), `logo_url`, `primary_color` (opcional, usando por defecto el color actual de la app), `currency` (`GTQ` o `USD`), `status` (`active` | `suspended`), `created_at`.
2. **Tabla `profiles`:** Vinculada a `auth.users`, con `organization_id`, `full_name`, `role` (`admin` | `member`, o roles personalizados por empresa si aplica) y un booleano `is_super_admin` exclusivo para mí.
3. **Aislamiento y gestión de usuarios y roles por empresa:**
   - Los usuarios y sus roles están **estrictamente divididos por empresa (`organization_id`)**.
   - **Panel de Usuarios de la Empresa (`/settings/users`):** Permite al rol `admin` de una empresa invitar/crear usuarios, asignar o cambiar sus roles y activar/desactivar accesos **únicamente dentro de su propia empresa**. Un usuario normal o `admin` de una empresa **jamás puede ver usuarios, roles ni datos de otras empresas**.
   - **Panel Super Admin (`/admin/organizations`):** Ruta protegida solo para `is_super_admin` donde yo soy el único que puede ver **todas las empresas**, crear nuevas organizaciones, editar su nombre, logo, color primario, moneda, activar o suspender su acceso y gestionar los usuarios/administradores de cualquier empresa.
4. **Identidad visual dinámica:** El sidebar, encabezado y PDFs de cotizaciones deben mostrar dinámicamente el nombre y logo de la `organization` del usuario que inició sesión, manteniendo el tema de colores base por defecto si la organización no define uno personalizado.

### 3. Módulos a Integrar / Adaptar

#### Módulo A: Clientes y Cotizaciones (CRM Comercial)
- **Directorio de clientes (`/clients`):** CRUD completo con nombre comercial, razón social, NIT, dirección, persona de contacto, teléfono, correo y notas.
- **Pipeline de oportunidades (`/pipeline`):** Vista sencilla (tablero o lista filtrable) con estados: `Prospecto`, a `Propuesta enviada`, a `Negociación`, a `Ganado` o `Perdido`.
- **Cotizaciones (`/quotes`):**
  - Crear cotización asociada a un cliente, con ítems dinámicos (descripción, cantidad, precio unitario, descuento), fecha de validez y notas/términos.
  - Cálculo automático de subtotal, descuento y total en la moneda de la organización.
  - Generación de **PDF limpio y descargable** con el logo, nombre comercial, razón social y NIT de la organización.
  - **Conversión en un clic:** Botón en cotizaciones con estado `Aprobada` que cree automáticamente un **Proyecto** activo copiando cliente, nombre, monto acordado y descripción.

#### Módulo B: Proyectos y Seguimiento (`/projects`)
- **Ficha de proyecto:** Cliente asociado, nombre, fecha de inicio, fecha de entrega estimada, monto acordado y estado (`En pausa`, `En curso`, `En revisión`, `Finalizado`).
- **Hitos / Entregables:** Lista dentro de cada proyecto con nombre de fase (ej. Diseño, Desarrollo, Pruebas, Entrega final), responsable (usuario de la misma organización), fecha límite, estado y porcentaje de avance general calculado automáticamente.
- **Adjuntos y enlaces:** Espacio para guardar enlaces externos (repositorios, Figma, Drive, contratos) y **subir archivos** directamente (contratos firmados, propuestas, documentos del proyecto) usando un dropzone estilo Origin UI conectado a Supabase Storage.

#### Módulo C: Cobros y Cuentas por Cobrar (`/finance/payments` o dentro de `/finance`)
- **Plan de pagos:** Asociado a un proyecto o contrato recurrente (ej. 50% anticipo, 50% contra entrega o mensualidades), con monto, fecha de vencimiento y estado (`Pendiente`, `Vencido`, `Pagado`).
- **Registro de ingresos con comprobantes:** Al marcar un pago como pagado o registrar un ingreso, guardar fecha, monto, método (`Transferencia`, `Depósito`, `Efectivo`), número de boleta/referencia y **subida obligatoria u opcional de comprobante de pago** (imagen o PDF en Supabase Storage) con vista previa o descarga directa.

#### Módulo D: Módulo de Gastos (`/expenses`)
- **CRUD completo de gastos:** Registro de fecha, monto, descripción/proveedor, categoría (`Hosting/Vercel/Supabase`, `Dominios`, `Honorarios`, `Oficina`, `Transporte`, `Software/Suscripciones`, `Otros`), método de pago, indicador de si es **deducible o no**, y campo opcional para asociarlo a un `project_id` específico (para calcular la rentabilidad real de cada proyecto).
- **Subida de facturas y recibos:** Soporte para adjuntar el comprobante o factura (imagen/PDF) en Supabase Storage con componente dropzone de Origin UI y vista previa rápida.
- **Filtros y resumen:** Filtrar por mes, categoría, proyecto o estado deducible, mostrando el total gastado en el período seleccionado.

#### Módulo E: Notificaciones Push, Preferencias y Bandeja de Entrada Persistente (`/inbox` y `/settings/notifications`)
- **Historial permanente (nunca se pierden):** Todas las alertas, avisos y mensajes del sistema deben guardarse en base de datos (ej. tabla `notifications` con `organization_id`, `user_id`, `module` [`clients` | `quotes` | `projects` | `finance` | `expenses` | `system`], `title`, `message`, `action_url`, `is_read`, `read_at`, `created_at`). No deben quedar únicamente como *toasts* o avisos temporales.
- **Bandeja de entrada general (`/inbox`):** Vista centralizada donde aparecen todas las notificaciones y mensajes de todos los módulos, con filtros por módulo, estado (leídas / no leídas) y botón para marcar como leída o "Marcar todas como leídas".
- **Bandeja de entrada por módulo:** Cada módulo principal (`Clientes/Cotizaciones`, `Proyectos`, `Cobros`, `Gastos`) debe incluir una pestaña, panel lateral o botón de bandeja filtrada que muestre exclusivamente el historial de notificaciones y mensajes correspondientes a ese módulo.
- **Notificaciones Push (Web Push):** Implementación con Service Worker y tabla `push_subscriptions` en Supabase (con RLS) para que los usuarios puedan recibir notificaciones push en su navegador o móvil (ej. al recibir un nuevo cobro vencido, un hito próximo a vencer, una cotización aprobada o un nuevo gasto/mensaje registrado).
- **Preferencias de notificación por usuario (`/settings/notifications`):** Cada usuario debe poder configurar sus preferencias (tabla `notification_preferences` vinculada a `user_id` y `organization_id`, con RLS):
  - **Interruptor maestro:** opción para **activar todas** o **desactivar todas** las notificaciones con un solo clic.
  - **Control granular por módulo:** switches individuales para activar o desactivar notificaciones por cada módulo (`Clientes`, `Cotizaciones`, `Proyectos`, `Cobros/Finanzas`, `Gastos`, `Sistema`).
  - La lógica de envío de notificaciones push y generación de alertas debe respetar estrictamente estas preferencias del usuario.
- **Campana en el header:** Icono de notificaciones con contador en tiempo real de no leídas, vista previa rápida, enlace directo a la bandeja general (`/inbox`) y acceso rápido a `/settings/notifications`.

#### Dashboard Principal (`/`)
- Tres tarjetas KPI principales con estilo Origin UI al entrar:
  1. **Cobrado del mes**
  2. **Por cobrar (indicando cuánto está vencido)**
  3. **Gastos y Utilidad neta del mes**
- Debajo, un resumen compacto de próximos cobros/entregables, proyectos activos, últimos gastos registrados y alertas recientes no leídas.

### 4. Forma de Trabajo
1. Primero **analiza el estado actual del repositorio** y dime qué ya existe, qué tablas/políticas RLS hay que agregar o modificar (incluyendo el aislamiento de usuarios/roles por empresa, el bucket y políticas de **Supabase Storage** para comprobantes/adjuntos y las tablas `notifications`, `push_subscriptions` y `notification_preferences`), y qué paquetes de Origin UI / shadcn y Web Push conviene instalar con `pnpm`.
2. Entrégame el **SQL de migración** (no destructivo con lo que ya existe) para tablas, enums, triggers y RLS.
3. Espera mi confirmación antes de empezar a modificar los archivos de código.