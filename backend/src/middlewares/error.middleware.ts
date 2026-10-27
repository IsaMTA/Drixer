import { AuthError } from '../modules/auth/auth.service.js';
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { Prisma } from "../generated/prisma/client.js";

import { CategoryError } from "../modules/categories/category.service.js";
import { ClothingItemError } from "../modules/clothing-items/clothing-item.service.js";
import { OutfitError } from '../modules/outfits/outfit.service.js';

export const errorMiddleware: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  if (error instanceof AuthError) {
    res.status(error.statusCode).json({message: error.message, ...(error.field ? {field: error.field} : {})});
    return;
  }
  if (error instanceof OutfitError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Datos inválidos",
      errors: error.issues,
    });
    return;
  }

  if (error instanceof CategoryError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  if (error instanceof ClothingItemError) {
    res.status(error.statusCode).json({
      error: error.message,
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res.status(409).json({
        message: "Ya existe un registro con esos datos",
      });
      return;
    }

    if (error.code === "P2025") {
      res.status(404).json({
        message: "Registro no encontrado",
      });
      return;
    }

    if (error.code === "P2003") {
      res.status(409).json({
        error: "La operación viola una relación entre registros.",
      });
      return;
    }
  }

  console.error("Error interno:", error);

  res.status(500).json({
    message: "Error interno del servidor",
  });
};
