import { CONTACT_EMAIL, GITHUB_URL } from '../../config';
import { useI18n } from '../../i18n';
import './app.css';

const UPDATED = 'diciembre de 2026';

function Contact() {
  return CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <a href={GITHUB_URL}>{GITHUB_URL}</a>;
}

function EnglishNote() {
  const { lang } = useI18n();
  return lang === 'en' ? <p className="notice">This document is available in Spanish only, as the service operates in Chile.</p> : null;
}

/*
 * Textos base redactados para un servicio educativo con datos de menores en Chile.
 * Deben revisarse con asesoría legal antes de un uso comercial.
 */

export function Privacy() {
  return (
    <section className="container app-page legal" lang="es">
      <EnglishNote />
      <h1>Política de privacidad</h1>
      <p className="updated">Última actualización: {UPDATED}</p>

      <h2>1. Quién es responsable</h2>
      <p>
        Numera es un servicio desarrollado por Ignacio Cartes. Para cualquier consulta sobre tus datos escribe a <Contact />.
      </p>

      <h2>2. Qué datos guardamos</h2>
      <ul>
        <li>
          <strong>Docentes y apoderados:</strong> nombre, correo, colegio (opcional) y contraseña, que se guarda cifrada.
        </li>
        <li>
          <strong>Estudiantes:</strong> solo el nombre que indica el docente (recomendamos nombre e inicial del apellido), un ícono y
          una clave de dibujos cifrada. No pedimos correo, RUT, fecha de nacimiento ni fotos.
        </li>
        <li>
          <strong>Resultados de práctica:</strong> sesiones realizadas, respuestas correctas, puntos, medallas y la estimación de
          dominio por habilidad.
        </li>
      </ul>

      <h2>3. Para qué los usamos</h2>
      <p>
        Solo para que el estudiante practique con ejercicios adaptados a su nivel, y para que su docente y su apoderado vean el
        avance. No vendemos datos, no mostramos publicidad y no usamos los datos de los estudiantes para perfilarlos con otros
        fines.
      </p>

      <h2>4. Autorización del apoderado</h2>
      <p>
        Un estudiante solo puede entrar y guardar progreso después de que su apoderado lo autoriza, en línea con el código de la
        carta entregada por el colegio o firmando la autorización en papel que recibe el docente.
      </p>

      <h2>5. Quién puede ver los datos</h2>
      <ul>
        <li>El docente ve los datos de los estudiantes de sus cursos.</li>
        <li>El apoderado ve solo los datos de los estudiantes que vinculó.</li>
        <li>El estudiante ve solo su propio progreso.</li>
      </ul>
      <p>
        El acceso se controla en la base de datos con reglas de seguridad por fila. Los datos se alojan en Supabase, que actúa
        como proveedor de infraestructura.
      </p>

      <h2>6. Cuánto tiempo los guardamos</h2>
      <p>
        Mientras el curso o la cuenta estén activos. Si el docente elimina un curso o a un estudiante, sus datos se borran. Si el
        apoderado retira la autorización, todo el progreso del estudiante se borra de inmediato.
      </p>

      <h2>7. Tus derechos</h2>
      <p>
        Puedes pedir acceso, rectificación, cancelación u oposición respecto de tus datos o los de tu hijo o hija, conforme a la
        Ley N° 19.628 sobre protección de la vida privada. El servicio se diseñó considerando también la Ley N° 21.719, que la
        reemplaza a partir de su entrada en vigencia. El apoderado puede retirar la autorización y borrar los datos en cualquier
        momento desde su cuenta.
      </p>

      <h2>8. Cambios a esta política</h2>
      <p>Si esta política cambia, lo informaremos en el sitio y, cuando corresponda, pediremos una nueva autorización.</p>
    </section>
  );
}

export function Terms() {
  return (
    <section className="container app-page legal" lang="es">
      <EnglishNote />
      <h1>Términos de uso</h1>
      <p className="updated">Última actualización: {UPDATED}</p>

      <h2>1. El servicio</h2>
      <p>
        Numera es una plataforma de práctica de matemáticas para 1° a 4° básico, con un panel de seguimiento para docentes y
        apoderados.
      </p>

      <h2>2. Cuentas</h2>
      <ul>
        <li>Las cuentas de docente y apoderado son personales. Eres responsable de mantener tu contraseña en reserva.</li>
        <li>
          El docente es responsable de registrar a sus estudiantes con datos mínimos y de obtener la autorización de los
          apoderados antes de que practiquen.
        </li>
        <li>Las claves de dibujos de los estudiantes deben entregarse solo a cada estudiante o a su apoderado.</li>
      </ul>

      <h2>3. Uso aceptable</h2>
      <p>
        No está permitido intentar acceder a datos de otros usuarios, interferir con el funcionamiento del servicio ni usarlo
        con fines distintos a los educativos.
      </p>

      <h2>4. Contenido</h2>
      <p>
        Los ejercicios se generan automáticamente y están organizados por ejes de las Bases Curriculares. Son un apoyo a la
        enseñanza y no reemplazan la evaluación del docente.
      </p>

      <h2>5. Disponibilidad</h2>
      <p>
        Trabajamos para que el servicio esté disponible y los datos respaldados, pero puede haber interrupciones por
        mantenimiento o causas externas.
      </p>

      <h2>6. Término</h2>
      <p>
        Puedes dejar de usar el servicio en cualquier momento. Para eliminar tu cuenta escribe a <Contact />.
      </p>

      <h2>7. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de la República de Chile.</p>
    </section>
  );
}
