# Puesta en producción

Numera funciona en dos modos:

- **Demo** (sin configuración): la práctica y el panel docente usan datos en el navegador.
- **Producción**: cuentas reales para docentes, apoderados y estudiantes, con los datos en **Supabase** (PostgreSQL).

El sitio sigue publicado en GitHub Pages. Solo hay que crear el proyecto de Supabase y conectar dos variables.

---

## 1. Crear el proyecto en Supabase

1. Crea una cuenta en [supabase.com](https://supabase.com) y un proyecto nuevo. El plan gratuito alcanza para empezar.
2. Elige la región más cercana a Chile (São Paulo) y guarda la contraseña de la base de datos.

## 2. Crear las tablas y la seguridad

1. En el proyecto, abre **SQL Editor → New query**.
2. Copia todo el contenido de [`supabase/migrations/0001_numera.sql`](../supabase/migrations/0001_numera.sql), pégalo y presiona **Run**.

Con esto se crean las tablas, las reglas de seguridad por fila (RLS) y las funciones.

## 3. Configurar la autenticación

En **Authentication**:

1. **Sign In / Providers → Email**: déjalo activado. La confirmación de correo puede quedar activada.
2. **Allow anonymous sign-ins**: **actívalo**. Los estudiantes no tienen correo; entran con una sesión anónima que se vincula a su ficha con el código del curso y sus 3 dibujos.
3. **URL Configuration**:
   - **Site URL**: `https://nacho12123.github.io/Numera/`
   - **Redirect URLs**: agrega `https://nacho12123.github.io/Numera/**` y, para desarrollo, `http://localhost:5173/**`.

**Recomendado antes de tener usuarios reales:**
- **SMTP propio** (Authentication → Emails → SMTP). El servicio de correo incluido en Supabase tiene un límite bajo de envíos por hora.
- **CAPTCHA** (Authentication → Attack Protection), para evitar abusos del registro y de las sesiones anónimas.

## 4. Conectar el sitio

Copia desde **Project Settings → API**:

- **Project URL** → `https://xxxx.supabase.co`
- **anon / publishable key**: es la clave pública. **Nunca** uses la clave `service_role` en el sitio.

Agrégalas en GitHub, en **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**:

| Nombre | Valor |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon / publishable key |

Después ve a **Actions**, abre "Tests y despliegue en GitHub Pages" y presiona **Run workflow**. Al terminar, el sitio muestra el botón **Entrar**.

Para desarrollo local, crea un archivo `.env.local` (está ignorado por Git):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu_clave_publica
```

## 5. Probar el flujo completo

1. **Docente**: Entrar → Soy docente → Crear cuenta. Crea un curso y agrega estudiantes. Anota los dibujos de cada uno.
2. **Apoderado**: imprime las cartas desde el curso. En otra sesión del navegador: Entrar → Soy apoderado → Crear cuenta, e ingresa el código de la carta.
   - Si el apoderado firma en papel, el docente marca **Registrar autorización en papel**.
3. **Estudiante**: Entrar → Soy estudiante → código del curso → nombre → 3 dibujos.
4. Practica una sesión y revisa el avance en el panel del docente y en la cuenta del apoderado.

---

## Cómo funciona la seguridad

| Quién | Cómo entra | Qué puede ver |
|---|---|---|
| Docente | Correo y contraseña | Sus cursos y los estudiantes de esos cursos |
| Apoderado | Correo y contraseña | Solo los estudiantes que vinculó con su código |
| Estudiante | Código de curso + 3 dibujos (sesión anónima) | Solo su propio progreso |

- Las claves de dibujos se guardan cifradas con bcrypt en una tabla sin acceso directo. Tras 5 intentos fallidos, la cuenta se bloquea 15 minutos.
- Sin autorización del apoderado, el estudiante no aparece al ingresar y no se guarda su progreso.
- Al retirar la autorización se borra todo el progreso del estudiante.
- El progreso solo se escribe mediante la función `record_session`, que valida y acota los valores.

Las pruebas automáticas de estas reglas están en [`supabase/rls.test.ts`](../supabase/rls.test.ts) y se ejecutan con `npm test`, usando PostgreSQL embebido (PGlite).

## Antes de un uso comercial

- Revisa la política de privacidad y los términos (`src/pages/app/Legal.tsx`) con asesoría legal.
- La nueva ley de datos personales (Ley 21.719) entra en vigencia el 15 de octubre de 2027.
- Activa los respaldos automáticos (plan Pro de Supabase) y un monitoreo de errores.
