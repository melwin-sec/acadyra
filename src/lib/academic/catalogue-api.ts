import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { createCatalogueHandlers } from "./catalogue-handlers";
import { createCatalogueRepository } from "./catalogue-repository";

const handlers = createCatalogueHandlers(createCatalogueRepository(prisma));

async function requestTime(
  request: Request,
  handler: (request: Request) => Promise<Response>,
): Promise<Response> {
  await connection();
  return handler(request);
}

export const catalogueApi = {
  regulations: (request: Request) => requestTime(request, handlers.regulations),
  programmes: (request: Request) => requestTime(request, handlers.programmes),
  branches: (request: Request) => requestTime(request, handlers.branches),
  semesters: (request: Request) => requestTime(request, handlers.semesters),
  subjects: (request: Request) => requestTime(request, handlers.subjects),
};
