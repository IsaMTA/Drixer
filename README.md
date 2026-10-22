# DRIXER

**DRIXER** es una aplicación web para gestionar un guardarropa digital, organizar prendas por categorías y crear combinaciones de outfits.

## Stack tecnológico

### Frontend
- Angular
- TypeScript
- LESS
- Angular Signals

### Backend
- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Prisma ORM

## Estructura del proyecto

```text
DRIXER/
├── frontend/       # Aplicación Angular
├── backend/        # API REST
├── package.json    # Configuración del monorepositorio
├── .gitignore
└── README.md
```

## Requisitos

- Node.js y npm
- PostgreSQL (para la etapa de persistencia)

## Instalación

Desde la raíz del proyecto:

```bash
npm install
```

## Ejecutar el proyecto

**Frontend:**

```bash
npm run dev:frontend
```

Disponible en: http://localhost:4200

**Backend:**

```bash
npm run dev:backend
```

Disponible en: http://localhost:3000

## API

Endpoint de verificación:

```http
GET /api/health
```

Respuesta esperada:

```json
{
  "status": "ok",
  "message": "DRIXER API funcionando correctamente"
}
```

## Estado del proyecto

- [x] Aplicación Angular inicial
- [x] Gestión de categorías con almacenamiento local
- [x] Configuración de Node.js y Express
- [x] Configuración de TypeScript
- [ ] Configuración de PostgreSQL y Prisma
- [ ] API REST de categorías
- [ ] Integración Angular con PostgreSQL
- [ ] Gestión persistente de prendas
- [ ] Creación y administración de outfits
