# ⚖️ ERP — Sistema de Gestión Judicial (NEXO / ERP Operador Judicial)

Sistema de administración de gestión jurídica para despachos de abogados. Permite gestionar expedientes, audiencias, clientes, facturación y notificaciones, con control de acceso por roles y trazabilidad de cambios.

Proyecto desarrollado en el marco de las **Pasantias de Ingeniería de Software**.

---

## 📋 Descripción general

El sistema ERP centraliza el flujo de trabajo de un despacho jurídico:

- **Expedientes**: registro y seguimiento de casos judiciales, con etapas del proceso (línea de tiempo).
- **Audiencias**: agenda de audiencias vinculadas a cada expediente.
- **Acuerdos de pago**: acuerdos pactados en un proceso, repartidos en cuotas mensuales; se registra el pago de cada cuota, se calcula el saldo y se marca la mora. Aparecen en el Dashboard y cada movimiento queda en el historial del expediente.
- **Clientes**: base de datos de clientes del despacho, relacionada formalmente con expedientes y facturas.
- **Facturación**: control de facturas emitidas, su estado y vencimiento.
- **Notificaciones**: alertas internas generadas automáticamente (audiencias próximas, plazos próximos o vencidos, facturas vencidas), sin duplicados.
- **Plazos procesales**: cálculo de fechas límite en días hábiles con los festivos de Colombia y, opcionalmente, descontando la vacancia judicial (Semana Santa y 20 de diciembre al 10 de enero).
- **Documentos e historial**: archivos adjuntos por expediente y registro visible de quién cambió qué y cuándo: cambios del expediente, documentos adjuntados o eliminados, etapas agregadas, modificadas o eliminadas y movimientos de los acuerdos de pago.
- **Menú desplegable con tres módulos**: Liquidación, Vigilancia judicial y Administración judicial.
- **Liquidación**: laboral, créditos, alimentos y cuotas de administración, con detalle del cálculo, supuestos, impresión y registro de lo guardado.
- **Vigilancia judicial**: seguimiento interno de procesos con enlaces anclados por proceso (consulta de procesos, estados, expediente digital), registro de actuaciones y alerta cuando pasan días sin movimiento.
- **Administración judicial**: Gestión de demanda (A1 Elaboración de demanda con formulario según el artículo 82 del CGP, verificación de requisitos y borrador editable; B1 Contestación de demanda con vencimiento en días hábiles y borrador), Citación de demanda (art. 291 y 292 CGP), Abogados (gestión de usuarios) y Audiencias y diligencias judiciales.
- **Gestión de usuarios**: alta, edición, activación y desbloqueo desde la aplicación, y recuperación de contraseña por correo.
- **Notificaciones**: pantalla propia con contador en el menú.

> Las pantallas de Panel, Clientes, Facturación y Reportes fueron retiradas del frontend en la reestructuración del menú; el backend y los datos de esas áreas se conservan (la API sigue disponible).

El sistema separa dos capas independientes, comunicadas mediante una API REST:

| Capa | Función |
|---|---|
| Backend | Lógica de negocio, base de datos, API REST, seguridad |
| Frontend | Interfaz visual que consume la API |

---

## 🧰 Lenguajes y Tecnologías Utilizadas

### Backend
| Tecnología | Uso |
|---|---|
| **Python 3.13** | Lenguaje principal del backend |
| **Django 6.1** | Framework web principal |
| **Django REST Framework** | Construcción de la API REST |
| **djangorestframework-simplejwt** | Autenticación mediante JWT |
| **django-axes** | Bloqueo por intentos fallidos de inicio de sesión |
| **django-simple-history** | Auditoría de cambios sobre expedientes |
| **django-cors-headers** | Control de CORS entre frontend y backend |
| **psycopg2-binary** | Conector de PostgreSQL para Python |
| **python-docx** y **reportlab** | Exportación de demandas y contestaciones a Word (.docx) y PDF |
| **API de Anthropic (Claude)** | Asistente de IA de demandas y contestaciones (opcional, con `ANTHROPIC_API_KEY`) |
| **PostgreSQL 17** | Motor de base de datos relacional |

### Frontend
| Tecnología | Uso |
|---|---|
| **JavaScript (JSX)** | Lenguaje principal del frontend |
| **React 19** | Librería de interfaz de usuario |
| **Vite 8** | Herramienta de construcción y servidor de desarrollo |
| **React Router DOM** | Enrutamiento entre pantallas |
| **Axios** | Cliente HTTP para consumir la API |
| **Recharts** | Gráficos de estadísticas (panel de control) |
| **lucide-react** | Librería de íconos |
| **Vitest + Testing Library** | Pruebas automatizadas del frontend |

### Herramientas de desarrollo
- **Git / GitHub** — control de versiones
- **Visual Studio Code** — entorno de desarrollo
- **Postman** — pruebas de la API REST

---

## 🧱 Arquitectura y estructura del proyecto

### Estilo de arquitectura

El sistema usa una **arquitectura cliente-servidor desacoplada en tres capas físicas**: una aplicación de una sola página (SPA) en el navegador, una **API REST sin estado** y una base de datos relacional. La autenticación es por tokens JWT, por lo que el servidor no guarda sesiones.

```mermaid
flowchart LR
    U[Usuario en el navegador] --> F[Frontend: SPA React + Vite]
    F -- "HTTPS · JSON · JWT" --> A[Backend: API REST Django + DRF]
    A --> D[(PostgreSQL)]
    A -. "opcional" .-> S[(Almacenamiento S3 compatible)]
    A -. "correo" .-> R[Resend]
```

**Backend: monolito modular.** Es una sola aplicación Django dividida en módulos por dominio (`expedientes`, `audiencias`, `acuerdos`, `clientes`, `demandas`, `liquidaciones`, `vigilancia`, `notificaciones`, `usuarios`, etc.). Cada módulo sigue la misma estructura en capas, adaptación del patrón MTV de Django a una API:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Modelo | `models.py` | Entidades, relaciones y persistencia con el ORM |
| Serializador | `serializers.py` | Validación de datos y reglas de negocio de entrada |
| Controlador | `views.py` | ViewSets de DRF: reciben la petición, aplican el alcance por rol y responden |
| Rutas | `urls.py` | Registro de los endpoints en un router |

El módulo `core` agrupa lo transversal: permisos por rol, el alcance de datos de cada usuario (`expedientes_visibles`), el cálculo de plazos en días hábiles, el resumen del Dashboard y los datos de demostración.

**Decisiones de diseño**

- **Las reglas y los permisos viven en el servidor.** El frontend solo presenta; aunque se alterara, la API rechaza lo que el rol no permite.
- **Alcance por rol:** administrador y socio director ven todo; abogados, secretarios y escribientes, solo sus expedientes; el rol cliente solo su perfil.
- **Trazabilidad:** historial automático de los campos del expediente (`django-simple-history`) y registro de eventos propios para documentos, etapas y acuerdos de pago (`EventoExpediente`).
- **Almacenamiento intercambiable:** los documentos van a la base de datos por defecto o a un servicio compatible con S3 si se configura, sin cambiar el resto del código.
- **Frontend por pantallas:** `pages/` (una por módulo), `components/` compartidos (menú, diálogos, estilos), `utils/` (formatos y mensajes de error) y `api.js` (cliente HTTP que añade el token y lo renueva).
- **Despliegue continuo:** tres servicios en Render (API, sitio estático y PostgreSQL); cada subida a `main` despliega automáticamente.

### Estructura de carpetas

```text
erp-operador-judicial/
├── config/ # Configuración del proyecto Django
│ ├── settings/
│ │ ├── base.py # Configuración común
│ │ ├── dev.py # Configuración de desarrollo
│ │ └── prod.py # Configuración de producción
│ └── urls.py # Enrutamiento principal de la API
├── usuarios/ # Modelo de usuario personalizado, con roles
├── expedientes/ # Expedientes, Juzgados, Etapas del proceso
├── audiencias/ # Audiencias judiciales
├── acuerdos/ # Acuerdos de pago y sus cuotas
├── clientes/ # Clientes del despacho
├── facturacion/ # Facturas
├── notificaciones/ # Notificaciones internas
├── liquidaciones/ # Liquidaciones guardadas y API de cálculo
├── vigilancia/ # Vigilancia judicial y actuaciones
├── demandas/ # Demandas, contestaciones y citaciones; flujo de aprobación; asistente de IA y exportación a PDF/Word
├── tareas/ # Tareas del despacho, comprobantes y flujo del dependiente
├── portal/ # Portal del cliente (mensajes y consulta de lo compartido)
├── core/ # Permisos por rol, cálculo de plazos (días hábiles), comando cargar_demo
├── frontend/ # Aplicación React (interfaz de usuario)
│ ├── src/
│ │ ├── pages/ # Liquidacion, Vigilancia, Demandas (A1), Contestaciones (B1), Citaciones, Abogados, Audiencias, Notificaciones, Expedientes, Login, etc.
│ │ ├── components/ # Sidebar, Layout, Borrador, AsistenteIA, SelectorClaseProceso, SelectorDespacho
│ │ ├── data/ # catalogos.js: ciudades y Entidad/Especialidad de la Rama Judicial, clases de proceso
│ │ ├── utils/ # permisos, formato, cuantía (mínima, menor y mayor), descargas
│ │ └── api.js # Cliente HTTP con autenticación JWT
│ └── package.json
├── requirements.txt # Dependencias de Python
├── manage.py
└── .env # Variables de entorno (NO se sube al repositorio)
```


---

## 🗄️ Modelo de Base de Datos

Motor: **PostgreSQL 17**.

### Entidades principales

- **Usuario** — extiende el usuario de Django, agrega `rol` y `telefono`.
- **Juzgado** — nombre, ciudad, materia.
- **Expediente** — entidad central, con historial de auditoría (`django-simple-history`).
- **EtapaProceso** — etapas del proceso judicial, relacionadas con un Expediente.
- **DocumentoExpediente** — archivos adjuntos de un Expediente (máx. 5 MB guardados en la base de datos; 25 MB si se configura almacenamiento externo compatible con S3).
- **Audiencia** — audiencia o diligencia judicial (`tipo`, `clase`) relacionada con un Expediente.
- **EventoExpediente** — registro del historial del expediente para documentos, etapas y acuerdos de pago (tipo, cambios en JSON, usuario y fecha). Se conserva aunque se elimine lo registrado.
- **AcuerdoPago** — acuerdo de pago de un Expediente (deudor, concepto, valor total, fecha, estado vigente o cancelado).
- **CuotaAcuerdo** — cuota de un acuerdo (número, valor, vencimiento y fecha de pago); de ellas se calculan el saldo y la mora.
- **Cliente** — relacionado formalmente con Expediente y Factura.
- **Factura** — relacionada opcionalmente con Expediente, y con Cliente.
- **Notificacion** — relacionada con Usuario; el campo `clave` evita duplicados.
- **Liquidacion** — liquidación guardada (laboral, crédito, alimentos o cuotas): datos de entrada y resultado en JSON, total, expediente opcional y quién la creó.
- **Vigilancia** — proceso vigilado (uno por Expediente), con los días de alerta sin movimiento.
- **ActuacionVigilancia** — actuaciones que se registran de un proceso vigilado.
- **EnlaceVigilancia** — enlaces anclados a un proceso vigilado (título, dirección http/https y nota).
- **Demanda** — A1: demanda con los campos de los requisitos del artículo 82 CGP (partes e identificación, apoderado, hechos, pruebas, juramento, fundamentos, notificaciones), estados, fechas de radicación, inadmisión y admisión, y borrador editable.
- **ContestacionDemanda** — B1: contestación con fecha de notificación, término en días hábiles, excepciones, pruebas y borrador.
- **Tarea** y **ComprobanteTarea** — tareas asignadas entre personas del despacho (fecha límite, expediente, estado) y los comprobantes o fotos de cargo que sube quien las ejecuta.
- **Mensaje** (portal) — mensajes entre el cliente y el despacho, por expediente.
- **UsoIA** — consultas diarias de cada usuario al asistente de IA (cuota por usuario y día).
- **Citacion** — citación (art. 291 CGP) o aviso (art. 292 CGP) con mensajería, guía y fechas de envío, entrega y notificación.

### Diagrama de Entidad-Relación

```mermaid
erDiagram
    USUARIO ||--o{ EXPEDIENTE : "abogado_asignado"
    USUARIO ||--o{ NOTIFICACION : "recibe"
    JUZGADO ||--o{ EXPEDIENTE : "tramita"
    CLIENTE ||--o{ EXPEDIENTE : "representa"
    CLIENTE ||--o{ FACTURA : "factura"
    EXPEDIENTE ||--o{ ETAPAPROCESO : "contiene"
    EXPEDIENTE ||--o{ AUDIENCIA : "tiene"
    EXPEDIENTE ||--o{ EVENTOEXPEDIENTE : "registra"
    EXPEDIENTE ||--o{ ACUERDOPAGO : "pacta"
    ACUERDOPAGO ||--o{ CUOTAACUERDO : "se paga en"
    EXPEDIENTE ||--o{ FACTURA : "genera"
    EXPEDIENTE ||--o{ DOCUMENTOEXPEDIENTE : "adjunta"
    EXPEDIENTE ||--o| VIGILANCIA : "se vigila"
    EXPEDIENTE ||--o{ LIQUIDACION : "se liquida"
    EXPEDIENTE ||--o{ DEMANDA : "origina"
    EXPEDIENTE ||--o{ CONTESTACIONDEMANDA : "origina"
    EXPEDIENTE ||--o{ CITACION : "origina"
    VIGILANCIA ||--o{ ACTUACIONVIGILANCIA : "registra"
    VIGILANCIA ||--o{ ENLACEVIGILANCIA : "ancla"
    DEMANDA ||--o{ CITACION : "notifica"
    CLIENTE ||--o{ DEMANDA : "demanda"
    CLIENTE ||--o{ CONTESTACIONDEMANDA : "contesta"
    USUARIO ||--o{ DEMANDA : "abogado_responsable"
    USUARIO ||--o{ CONTESTACIONDEMANDA : "abogado_responsable"
    USUARIO ||--o{ CITACION : "abogado_responsable"
    USUARIO ||--o{ LIQUIDACION : "crea"

    USUARIO {
        int id PK
        string username
        string email
        string first_name
        string last_name
        string rol
        string telefono
    }

    JUZGADO {
        int id PK
        string nombre
        string ciudad
        string materia
    }

    CLIENTE {
        int id PK
        string nombre
        string tipo_documento
        string numero_documento
        string telefono
        string email
        string direccion
    }

    EXPEDIENTE {
        int id PK
        string numero
        int juzgado_id FK
        int cliente_id FK
        string demandante
        string demandado
        string materia
        string estado
        int abogado_asignado_id FK
        datetime creado_en
    }

    ETAPAPROCESO {
        int id PK
        int expediente_id FK
        string nombre
        date fecha_limite
        string estado
        int orden
    }

    AUDIENCIA {
        int id PK
        int expediente_id FK
        string tipo
        string clase
        datetime fecha_hora
        string lugar
        string observaciones
    }

    FACTURA {
        int id PK
        string numero
        int expediente_id FK
        int cliente_id FK
        string concepto
        decimal monto
        string estado
        date fecha_emision
        date fecha_vencimiento
        date fecha_pago
    }

    NOTIFICACION {
        int id PK
        int usuario_id FK
        string tipo
        string mensaje
        boolean leida
        datetime creada_en
    }

    DOCUMENTOEXPEDIENTE {
        int id PK
        int expediente_id FK
        string nombre
        string tipo_contenido
        int tamano
        binary contenido
        int subido_por_id FK
        datetime subido_en
    }

    LIQUIDACION {
        int id PK
        string tipo
        string referencia
        int expediente_id FK
        json datos
        json resultado
        decimal total
        int creado_por_id FK
        datetime creado_en
    }

    VIGILANCIA {
        int id PK
        int expediente_id FK
        boolean activa
        int dias_alerta
        string observaciones
        datetime creado_en
    }

    ACTUACIONVIGILANCIA {
        int id PK
        int vigilancia_id FK
        date fecha
        string descripcion
        int registrada_por_id FK
    }

    ENLACEVIGILANCIA {
        int id PK
        int vigilancia_id FK
        string titulo
        string url
        string nota
        int creado_por_id FK
    }

    DEMANDA {
        int id PK
        string clase_proceso
        int cliente_id FK
        int expediente_id FK
        int juzgado_id FK
        string demandante
        string demandado
        decimal cuantia
        string estado
        date fecha_radicacion
        date fecha_inadmision
        date fecha_admision
        int abogado_responsable_id FK
        string borrador
    }

    CONTESTACIONDEMANDA {
        int id PK
        string clase_proceso
        string demandante
        string demandado
        int cliente_id FK
        int expediente_id FK
        date fecha_notificacion
        int dias_termino
        string estado
        date fecha_presentacion
        int abogado_responsable_id FK
        string borrador
    }

    CITACION {
        int id PK
        int demanda_id FK
        int expediente_id FK
        string destinatario
        string tipo
        string ubicacion
        string estado
        date fecha_envio
        string guia
        date fecha_entrega
        date fecha_notificacion
        int abogado_responsable_id FK
    }
```

> El diagrama anterior está escrito en sintaxis **Mermaid**; GitHub lo renderiza automáticamente como diagrama visual al visualizar este archivo.

Todas las tablas de seguridad de **django-axes** (control de intentos de acceso) también forman parte del esquema.

---

## ⚙️ Requisitos previos

- Python 3.11 o superior
- Node.js 22 LTS o superior
- PostgreSQL 15 o superior
- Git

---

## 🚀 Instalación y configuración del entorno

### 1. Clona el repositorio

```bash
git clone https://github.com/Samhell2026/NEXO.git
cd NEXO
```

### 2. Backend (Django)

Crea y activa el entorno virtual:

```bash
python -m venv venv
# Windows
venv\Scripts\Activate.ps1
# Linux/Mac
source venv/bin/activate
```

Instala las dependencias:

```bash
pip install -r requirements.txt
```

Crea el archivo `.env` en la raíz del proyecto:

DEBUG=True
SECRET_KEY=genera-una-clave-larga-y-aleatoria
DATABASE_URL=postgres://usuario:password@localhost:5432/erp_judicial
ALLOWED_HOSTS=localhost,127.0.0.1


Genera una `SECRET_KEY` segura:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

### 3. Base de datos

```sql
CREATE DATABASE erp_judicial;
```

```bash
python manage.py migrate
python manage.py createsuperuser
```

### 4. Levanta el servidor de Django

```bash
python manage.py runserver
```

API: `http://127.0.0.1:8000/` · Admin: `http://127.0.0.1:8000/admin/`

### 5. Frontend (React)

```bash
cd frontend
npm install
npm run dev
```

Aplicación: `http://localhost:5173/`

---

## 🔐 Seguridad implementada

- Autenticación por **JWT**, con renovación automática de token en el frontend.
- **django-axes**: bloqueo de cuentas tras intentos fallidos de inicio de sesión (por usuario e IP).
- **django-simple-history**: auditoría de cambios sobre `Expediente`, visible en la pantalla del expediente.
- **Permisos por rol**: `abogado`, `secretario_juridico` y `escribiente` solo ven sus expedientes asignados; `administrador` y `socio_director` ven todos.
- **Recuperación de contraseña** con enlace de un solo uso y vigencia de 1 hora; no revela si el correo existe y está limitada a 30 solicitudes por hora.
- Variables sensibles fuera del control de versiones (`.env`, `.gitignore`).

---

## 🛣️ Endpoints principales de la API

| Endpoint | Método | Descripción |
|---|---|---|
| `/api/token/` | POST | Inicio de sesión |
| `/api/token/refresh/` | POST | Renueva el access token |
| `/api/expedientes/` | GET, POST | Listar / crear expedientes |
| `/api/expedientes/{id}/` | GET, PATCH, DELETE | Detalle / editar / eliminar |
| `/api/audiencias/` | GET, POST, PATCH, DELETE | CRUD de audiencias |
| `/api/acuerdos-pago/` | GET, POST, PATCH, DELETE | Acuerdos de pago con cuotas (`?expediente=`); `POST /{id}/pagar/` y `POST /{id}/reabrir/` con `{cuota}` |
| `/api/clientes/` | GET, POST, PATCH, DELETE | CRUD de clientes |
| `/api/facturas/` | GET, POST, PATCH, DELETE | CRUD de facturas |
| `/api/notificaciones/` | GET, PATCH | Notificaciones del usuario |
| `/api/dashboard/stats/` | GET | Estadísticas del panel |
| `/api/dashboard/resumen/` | GET | Resumen del Dashboard según el rol (totales, casos por rama, plazos, audiencias, acuerdos de pago) |
| `/api/etapas/` | GET, POST, PATCH, DELETE | Etapas del proceso (cada cambio queda en el historial del expediente) |
| `/api/perfil/` | GET, PATCH | Perfil del usuario autenticado |
| `/api/plazos/calcular/?dias=N[&vacancia=true]` | GET | Fecha límite en N días hábiles (festivos de Colombia; con `vacancia=true` descuenta la vacancia judicial) |
| `/api/expedientes/{id}/historial/` | GET | Historial de cambios del expediente |
| `/api/expedientes/{id}/documentos/` | GET, POST | Listar / adjuntar documentos |
| `/api/expedientes/{id}/documentos/{doc_id}/` | GET, DELETE | Descargar / eliminar documento |
| `/api/gestion-usuarios/` | GET, POST, PATCH | Gestión de usuarios (administrador y socio director) |
| `/api/gestion-usuarios/{id}/desbloquear/` | POST | Reinicia el bloqueo por intentos fallidos |
| `/api/liquidaciones/calcular/` | POST | Calcula una liquidación (laboral, credito, alimentos o cuotas) sin guardar |
| `/api/liquidaciones/` | GET, POST, DELETE | Liquidaciones guardadas |
| `/api/vigilancia/` | GET, POST, PATCH, DELETE | Procesos en vigilancia |
| `/api/vigilancia/{id}/actuaciones/` | GET, POST | Actuaciones del proceso vigilado |
| `/api/vigilancia/{id}/enlaces/` | GET, POST | Enlaces anclados al proceso vigilado |
| `/api/vigilancia/{id}/enlace/{enlace_id}/` | DELETE | Quita un enlace anclado |
| `/api/demandas/` | GET, POST, PATCH, DELETE | A1 · Elaboración de demanda |
| `/api/demandas/{id}/generar-borrador/` | GET | Borrador de la demanda desde plantilla (no lo guarda) |
| `/api/demandas/{id}/asistente-ia/` | GET / POST | Asistente de IA: GET devuelve el análisis guardado; POST lo genera (`{"regenerar": true}` fuerza uno nuevo; si nada cambió reutiliza el guardado sin gastar cuota) |
| `/api/demandas/{id}/documento/?formato=pdf\|docx` | GET | Descarga el escrito (borrador guardado o plantilla) en PDF o Word |
| `/api/contestaciones/` | GET, POST, PATCH, DELETE | B1 · Contestación de demanda |
| `/api/contestaciones/{id}/generar-borrador/` | GET | Borrador de la contestación |
| `/api/contestaciones/{id}/asistente-ia/` | GET / POST | Igual que en demandas |
| `/api/contestaciones/{id}/documento/?formato=pdf\|docx` | GET | Descarga la contestación en PDF o Word |
| `/api/citaciones/` | GET, POST, PATCH, DELETE | Citaciones (art. 291) y avisos (art. 292) |
| `/api/tareas/` | GET, POST, PATCH, DELETE | Tareas (`?estado=`, `?mias=1`, `?expediente=`); `GET, POST /{id}/comprobantes/` y `GET, DELETE /{id}/comprobantes/{id}/` |
| `/api/demandas/{id}/enviar/`, `aprobar/`, `devolver/` | POST | Flujo de aprobación (igual en `/api/contestaciones/` y `/api/citaciones/`); `devolver` pide `{motivo}` |
| `/api/expedientes/{id}/documentos/{doc_id}/compartir/` | POST | Publica u oculta un documento en el portal del cliente (solo abogado) |
| `/api/mensajes/` | GET, POST | Conversación con el cliente (`?expediente=`) |
| `/api/portal/expedientes/` | GET | Procesos del cliente (portal) |
| `/api/portal/expedientes/{id}/documentos/` | GET, POST | Documentos compartidos / subir un documento al despacho |
| `/api/portal/expedientes/{id}/mensajes/` | GET, POST | Mensajes del cliente con el despacho |
| `/api/portal/facturas/` | GET | Facturas del cliente |
| `/api/auditoria/` | GET | Actividad e inicios de sesión (`?usuario=`, `?desde=`, `?hasta=`); solo administrador |
| `/api/password-reset/` | POST | Solicita el enlace de recuperación |
| `/api/password-reset/confirmar/` | POST | Establece la contraseña nueva |

---

## ⚖️ Reglas de negocio

- **Radicado**: 23 dígitos (ciudad DANE 5 + corporación 2 + especialidad 2 + despacho 3 + año 4 + consecutivo 5 + recurso 2). Se rechaza cualquier otro formato.
- **Plazos**: los días hábiles excluyen sábados, domingos y festivos de Colombia (Ley Emiliani y Semana Santa); el conteo inicia el día hábil siguiente. La vacancia judicial (Semana Santa y del 20 de diciembre al 10 de enero, art. 146 de la Ley 270 de 1996) se descuenta solo si se activa `PLAZOS_CON_VACANCIA=true` o se envía `vacancia=true` al calcular; no considera suspensiones de términos decretadas por el Consejo Superior ni las actuaciones que no se suspenden en vacancia (p. ej. tutelas): confirme siempre el vencimiento.
- **Notificaciones automáticas**: audiencias y plazos en los próximos 3 días, plazos vencidos y facturas vencidas o por vencer (estas últimas solo para administrador y socio director).
- **Liquidaciones**: las tasas (interés bancario corriente, usura), el salario mínimo y el auxilio de transporte se digitan según la certificación vigente. Los abonos de un crédito se imputan primero a intereses y luego a capital. La liquidación laboral no incluye sanción moratoria, aportes ni retención.
- **Alimentos**: la cuota se incrementa cada 1 de enero con el porcentaje digitado; el interés es opcional (tasa digitada); los abonos se restan del total. Verifique los valores con la sentencia o el acuerdo.
- **Demandas (A1) y artículo 82 CGP**: el formulario recoge los numerales del artículo 82 (juez, partes con identificación y domicilio, apoderado, pretensiones, hechos numerados, pruebas, juramento estimatorio, fundamentos de derecho, cuantía, notificaciones y demás requisitos). La demanda se puede guardar incompleta; el sistema muestra cuántos numerales cumple (x/10) y qué falta. Las personas jurídicas se identifican con NIT, el documento del demandado es opcional y se puede indicar que se desconoce su domicilio (parágrafo 1). Es una ayuda de revisión: el abogado verifica los requisitos especiales de cada clase de proceso.
- **Asistente de IA (A1 y B1)**: panel «Asistente de análisis (IA)» en el detalle de demandas y contestaciones. Genera resumen, borrador completo, conclusiones, medidas sugeridas y datos por verificar conforme al CGP colombiano; el resultado queda guardado y se reutiliza mientras los datos no cambien. Siempre es una sugerencia que el abogado debe verificar. Variables de entorno: `ANTHROPIC_API_KEY` (sin ella el panel muestra «no configurada»), `ANTHROPIC_MODEL` (por omisión `claude-sonnet-5-5`) e `IA_CUOTA_DIARIA` (consultas nuevas por usuario y día, 20 por omisión). Los datos del caso se envían a la API de Anthropic: tenerlo en cuenta frente a la Ley 1581 de 2012 (habeas data). Los escritos se descargan en PDF o Word desde el editor de borrador.
- **Especialidad de la Rama Judicial (A1 y B1)**: el selector «Especialidad» de la clase de proceso muestra la «Entidad/Especialidad» tal como aparece en la Consulta de Procesos de la Rama Judicial, según el municipio elegido en «Despacho judicial» (56 ciudades, 536 opciones copiadas de la página el 30 de noviembre de 2026). Al elegirla, las clases de proceso se filtran por su materia (civil, familia, laboral, penal, administrativa, restitución de tierras). Si la Rama cambia sus listas, se actualizan en `frontend/src/data/catalogos.js`.
- **Cuantía (A1)**: según el artículo 25 del CGP, el sistema clasifica la cuantía en mínima (hasta 40 SMLMV), menor (más de 40 y hasta 150 SMLMV) y mayor (más de 150 SMLMV). Con el salario mínimo de 2026 ($1.750.905) los límites son $70.036.200 y $262.635.750. La categoría se muestra al escribir el valor, en la lista y en el detalle. El salario mínimo está en una sola constante (`SMLMV`, en `frontend/src/utils/cuantia.js`); debe actualizarse cuando cambie.
- **PDF y Word (A1 y B1)**: desde el formulario («Guardar y descargar PDF / Word») y desde el editor de borrador del detalle se descarga el escrito en PDF o Word. El archivo sale del borrador guardado o, si no hay, de la plantilla con los datos registrados.
- **Demandas (A1)**: una demanda inadmitida tiene 5 días hábiles para subsanarse (art. 90 CGP); el sistema calcula el vencimiento y avisa. El borrador es un punto de partida desde plantilla, que el abogado debe revisar.
- **Contestación (B1)**: 20 días hábiles desde la notificación por defecto (editable entre 1 y 90); se marca extemporánea si se presenta después del vencimiento.
- **Citación**: el plazo para comparecer cuenta 5, 10 o 30 días hábiles desde la entrega según el demandado esté en el mismo municipio, en otro o en el exterior; el aviso se considera surtido el día hábil siguiente a su entrega (supuesto: verifique con el despacho).
- **Vigilancia**: se alerta cuando un proceso vigilado supera los días configurados sin actuaciones registradas; los enlaces solo admiten http/https; no se conecta a la Rama Judicial.
- **Alcance por rol**: abogados y secretarios ven demandas, contestaciones y citaciones propias o de sus expedientes; administrador y socio director ven todas.
- **Ingresos del mes**: suma de facturas pagadas según su fecha de pago.

---

## 🧪 Pruebas y datos de demostración

```bash
python manage.py test                 # pruebas automatizadas del backend
cd frontend && npm test               # pruebas automatizadas del frontend (Vitest + Testing Library)
python manage.py cargar_demo          # carga casos de ejemplo (idempotente)
python manage.py generar_notificaciones
```

Variables opcionales: `CARGAR_DEMO=1` (carga la demo en el despliegue), `DEMO_PASSWORD` (crea usuarios demo de cada rol), `RESEND_API_KEY` y `DEFAULT_FROM_EMAIL` (envío real de correos), `FRONTEND_URL` (enlace de recuperación), `PLAZOS_CON_VACANCIA` (`true` descuenta la vacancia judicial en todos los plazos) y las variables de almacenamiento externo de documentos (ver más abajo).

### Almacenamiento externo de documentos (opcional)

Por defecto los adjuntos se guardan en la base de datos (máx. 5 MB). Para guardarlos en un servicio compatible con S3 (Amazon S3, Cloudflare R2, Backblaze B2, Supabase Storage, MinIO) y subir el límite a 25 MB:

1. `pip install boto3` y `pip freeze > requirements.txt`.
2. Defina en Render: `DOCUMENTOS_BUCKET`, `DOCUMENTOS_ACCESS_KEY_ID`, `DOCUMENTOS_SECRET_ACCESS_KEY` y, según el proveedor, `DOCUMENTOS_ENDPOINT_URL` y `DOCUMENTOS_REGION`.
3. Opcional: `python manage.py migrar_documentos_a_externo --simular` y luego sin `--simular` para pasar los documentos que ya estaban en la base de datos.

Los documentos antiguos siguen descargándose aunque no se migren.

---

## 👥 Roles de usuario

| Rol | Alcance |
|---|---|
| `administrador` | Gestiona usuarios, roles, finanzas y la auditoría; ve todos los expedientes. No aprueba trabajo jurídico |
| `abogado` | Sus expedientes asignados (el abogado marcado como **socio** ve todos). Aprueba escritos y decide qué se comparte con el cliente |
| `secretario_juridico` (Secretaria) | Los expedientes donde está en el equipo de apoyo; prepara escritos y asigna tareas |
| `escribiente` | Los expedientes donde está en el equipo de apoyo; redacta borradores que el abogado aprueba |
| `dependiente` | Solo sus tareas («Mis tareas»): marca avance y sube comprobantes o fotos de cargo |
| `cliente` | Portal «Mi portal»: solo lo suyo (proceso, documentos compartidos, mensajes y facturas) |

Los permisos por módulo (Ver, Crear, Editar, Eliminar, Aprobar) están en `core/permisos.py` (`MATRIZ`) y se aplican en el servidor; el menú solo refleja lo que cada rol puede usar.

**Flujo de aprobación:** el escribiente o la secretaria preparan demandas, contestaciones y citaciones como *borrador* y los envían a aprobación; el abogado los aprueba o los devuelve con el motivo. Un escrito no avanza (radicada, presentada, enviada…) hasta ser aprobado, y al aprobarlo el cliente recibe un aviso.

**Tareas:** el personal jurídico asigna tareas a otras personas del despacho (con fecha límite y expediente); el asignado las marca como realizadas y adjunta comprobantes. Hay avisos de asignación, cumplimiento y vencimiento.

**Portal del cliente:** el administrador vincula el usuario con rol Cliente a su ficha de cliente. El cliente ve el estado y las audiencias de sus procesos, los documentos que el abogado le comparte, puede subir los suyos, escribir al despacho y consultar sus facturas. El despacho lo avisa por el portal y por correo.

**Auditoría:** el administrador consulta, solo en lectura, quién hizo qué y cuándo en los expedientes y los inicios de sesión.

**Alta de usuarios:** el administrador crea la cuenta con una contraseña temporal y el sistema envía un correo de bienvenida. En su primer ingreso la persona debe cambiar la contraseña y autorizar el tratamiento de sus datos personales (Ley 1581 de 2012); hasta entonces el servidor rechaza cualquier otra petición.

---

## 🌐 Despliegue en línea

La aplicación está desplegada en [Render](https://render.com) (plan gratuito) como ambiente de demostración.

| Componente | Dirección |
|---|---|
| Aplicación (frontend) | https://erp-frontend-wo14.onrender.com |
| API REST (backend) | https://erp-backend-dxe7.onrender.com |
| Panel de administración | https://erp-backend-dxe7.onrender.com/admin/ |

> El backend se suspende tras 15 minutos sin uso y la primera petición puede tardar cerca de un minuto. La base de datos PostgreSQL gratuita expira a los 30 días de su creación.

**Backend (Web Service, Python 3)**
- Build Command: `./build.sh` (instala dependencias, `collectstatic`, `migrate` y crea el superusuario si no existe)
- Start Command: `gunicorn config.wsgi:application`
- Variables de entorno: `DJANGO_SETTINGS_MODULE=config.settings.prod`, `SECRET_KEY`, `DATABASE_URL`, `DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `DJANGO_SUPERUSER_USERNAME`, `DJANGO_SUPERUSER_EMAIL`
- Opcionales del asistente de IA: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (por omisión `claude-sonnet-5-5`) e `IA_CUOTA_DIARIA` (20). La clave se crea en console.anthropic.com a nombre de quien asuma el costo del servicio y se guarda solo en las variables de entorno de Render, nunca en el repositorio.

**Frontend (Static Site)**
- Root Directory: `frontend`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Variable de entorno: `VITE_API_URL=https://erp-backend-dxe7.onrender.com/api`

> **Importante:** la base de datos gratuita de Render vence el 5 de diciembre de 2026; hay que pasarla a un plan de pago o migrar los datos antes de esa fecha.

## 🧩 Estado del proyecto

- [x] Backend: usuarios, expedientes, audiencias, clientes, facturación, notificaciones
- [x] API REST con autenticación JWT
- [x] Seguridad: axes, auditoría, permisos por rol
- [x] Relaciones formales de base de datos (Cliente ↔ Expediente ↔ Factura)
- [x] Frontend: pantallas de los tres módulos del menú, Expedientes (acceso desde los módulos), Notificaciones y Configuración
- [x] Despliegue en línea (ambiente de demostración en Render) 
- [x] Radicado de 23 dígitos, cálculo de plazos en días hábiles, notificaciones automáticas
- [x] Documentos adjuntos, historial visible, gestión de usuarios y recuperación de contraseña
- [x] Pruebas automatizadas del backend
- [x] Menú desplegable: Liquidación (laboral, créditos, alimentos, cuotas), Vigilancia judicial con enlaces y Administración judicial (A1, B1, citación, abogados, audiencias y diligencias)
- [x] Dashboard con totales, casos por rama y paneles desplegables; menú lateral plegable
- [x] Clientes y abogados: alta desde el sistema y selección en A1 y B1
- [x] Usuarios por rol creados solo por el administrador, correo de bienvenida y primer ingreso (cambio de contraseña y autorización de datos)
- [x] Pruebas automatizadas del frontend (Vitest + Testing Library)
- [x] Almacenamiento externo de documentos (opcional, compatible con S3)
- [x] Vacancia judicial en el cálculo de plazos (opcional)
- [x] Historial de cambios completo: documentos, etapas y acuerdos de pago, además de los campos del expediente
- [x] Acuerdos de pago con cuotas, saldo, mora, y presencia en el Dashboard y en el historial
- [x] Dashboard con fecha y hora en vivo
- [x] Roles y permisos según la matriz del ingeniero (6 roles, alcance por expediente, permisos V/C/E/X/A)
- [x] Tareas y flujo del dependiente, con comprobantes y avisos
- [x] Aprobación del abogado para demandas, contestaciones y citaciones
- [x] Portal del cliente (procesos, documentos compartidos, mensajes, facturas) y avisos por correo
- [x] Auditoría para el administrador y panel de tareas/aprobaciones en el Dashboard
- [x] Asistente de IA en demandas y contestaciones (resumen, borrador, conclusiones y medidas; resultado guardado y cuota diaria), en el formulario y en el detalle
- [x] Descarga de demandas y contestaciones en PDF y Word, también desde el formulario
- [x] Especialidad como en la Rama Judicial, según el municipio del despacho (56 ciudades)
- [x] Cuantía mínima, menor y mayor (art. 25 CGP, salario mínimo 2026)
- [ ] Clave de la API de IA configurada en Render por quien asuma el costo (pendiente de la persona responsable)
- [ ] Validación con usuarios del oficio (abogados / secretarios de juzgado): guía y formatos listos en `docs/GUIA_VALIDACION_USUARIOS.md`

---

## 👤 Autor

Proyecto desarrollado como parte de las pasantias de Ingeniería de Software.

