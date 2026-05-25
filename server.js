import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

// Ruta al archivo de datos
const dataPath = path.join(__dirname, 'datos', 'asistencia.json');

// Función para leer datos
function readStudentData() {
  try {
    const data = fs.readFileSync(dataPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error leyendo datos:', error);
    return [];
  }
}

// Función para guardar datos
function saveStudentData(data) {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error guardando datos:', error);
    return false;
  }
}

// RUTAS

// GET - Obtener todos los estudiantes
app.get('/api/estudiantes', (req, res) => {
  try {
    const estudiantes = readStudentData();
    res.json(estudiantes);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener estudiantes' });
  }
});

// GET - Obtener estudiante por ID
app.get('/api/estudiantes/:id', (req, res) => {
  try {
    const estudiantes = readStudentData();
    const estudiante = estudiantes.find(e => e.id == req.params.id);
    if (estudiante) {
      res.json(estudiante);
    } else {
      res.status(404).json({ error: 'Estudiante no encontrado' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener estudiante' });
  }
});

// POST - Marcar asistencia
app.post('/api/marcar-asistencia', (req, res) => {
  try {
    const { estudiante_id, asistio, fecha } = req.body;

    if (!estudiante_id) {
      return res.status(400).json({ error: 'ID de estudiante requerido' });
    }

    let estudiantes = readStudentData();
    const estudiante = estudiantes.find(e => e.id == estudiante_id);

    if (!estudiante) {
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }

    // Actualizar datos
    estudiante.asistio = asistio !== undefined ? asistio : true;
    estudiante.fecha = fecha || new Date().toISOString();

    // Guardar cambios
    if (saveStudentData(estudiantes)) {
      res.json({
        success: true,
        message: `Asistencia marcada para ${estudiante.nombre}`,
        estudiante
      });
    } else {
      res.status(500).json({ error: 'Error al guardar asistencia' });
    }
  } catch (error) {
    console.error('Error en POST marcar-asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST - Marcar asistencia múltiple
app.post('/api/marcar-asistencia-batch', (req, res) => {
  try {
    const { registros } = req.body;

    if (!Array.isArray(registros)) {
      return res.status(400).json({ error: 'Se requiere array de registros' });
    }

    let estudiantes = readStudentData();
    const updated = [];
    const notFound = [];

    registros.forEach(reg => {
      const estudiante = estudiantes.find(e => e.id == reg.estudiante_id);
      if (estudiante) {
        estudiante.asistio = reg.asistio !== undefined ? reg.asistio : true;
        estudiante.fecha = reg.fecha || new Date().toISOString();
        updated.push(estudiante);
      } else {
        notFound.push(reg.estudiante_id);
      }
    });

    if (saveStudentData(estudiantes)) {
      res.json({
        success: true,
        updated: updated.length,
        notFound,
        message: `${updated.length} estudiantes actualizados`
      });
    } else {
      res.status(500).json({ error: 'Error al guardar asistencia' });
    }
  } catch (error) {
    console.error('Error en POST marcar-asistencia-batch:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// GET - Estadísticas generales
app.get('/api/estadisticas', (req, res) => {
  try {
    const estudiantes = readStudentData();
    const total = estudiantes.length;
    const presentes = estudiantes.filter(e => e.asistio === true).length;
    const ausentes = total - presentes;
    const tasaAsistencia = total > 0 ? Math.round((presentes / total) * 100) : 0;

    // Estadísticas por materia
    const materias = {};
    estudiantes.forEach(e => {
      if (!materias[e.materia]) {
        materias[e.materia] = {
          nombre: e.materia,
          total: 0,
          presentes: 0,
          ausentes: 0
        };
      }
      materias[e.materia].total++;
      if (e.asistio) {
        materias[e.materia].presentes++;
      } else {
        materias[e.materia].ausentes++;
      }
    });

    res.json({
      general: {
        total,
        presentes,
        ausentes,
        tasaAsistencia
      },
      por_materia: Object.values(materias)
    });
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener estadísticas' });
  }
});

// POST - Resetear asistencia (opcional)
app.post('/api/resetear-asistencia', (req, res) => {
  try {
    let estudiantes = readStudentData();
    estudiantes.forEach(e => {
      e.asistio = false;
      e.fecha = '';
    });

    if (saveStudentData(estudiantes)) {
      res.json({ success: true, message: 'Asistencia reseteada' });
    } else {
      res.status(500).json({ error: 'Error al resetear asistencia' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`\n✅ Servidor UPSA QRAsist ejecutándose en http://localhost:${PORT}`);
  console.log(`📁 Frontend: http://localhost:${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api\n`);
});
