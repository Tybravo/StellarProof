"use client";

import SwaggerUI from "swagger-ui-react";
import "swagger-ui-react/swagger-ui.css";

import type { OpenApiDocument } from "./openapi";

export default function SwaggerReference({ spec }: { spec: OpenApiDocument }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
      <SwaggerUI spec={spec} docExpansion="list" defaultModelsExpandDepth={-1} />
    </div>
  );
}
