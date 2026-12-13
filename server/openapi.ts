import type { Express } from "express";
import swagger from "swagger-ui-express";
const string = { type: "string" },
  positive = { type: "integer", minimum: 1, maximum: 10000000 };
const credentials = {
  email: { type: "string", format: "email" },
  password: { type: "string", minLength: 8 },
};
const event = {
  code: { ...string, pattern: "^[A-Za-z0-9_-]{1,30}$" },
  name: string,
  venue: string,
  category: string,
  description: string,
  date: { ...string, format: "date-time" },
  price: { type: "number", minimum: 0, maximum: 1000000, multipleOf: 0.01 },
  image: { type: "integer", minimum: 1, maximum: 15 },
};
function body(properties: object, required = Object.keys(properties)) {
  return {
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties,
            ...(required.length ? { required } : {}),
          },
        },
      },
    },
  };
}
const id = { name: "id", in: "path", required: true, schema: positive };
const publicAccess = { security: [] };
function operation(summary: string, params: object = {}, status = 200) {
  return {
    summary,
    ...params,
    responses: {
      [status]: { description: summary },
      default: {
        description: "Request failed",
        content: {
          "application/json": {
            schema: { type: "object", properties: { error: string } },
          },
        },
      },
    },
  };
}
export const specification = {
  openapi: "3.0.3",
  info: {
    title: "Passline",
    version: "2.0.0",
    description:
      "Amounts in INR. Dates are ISO 8601 timestamps. Use the token returned by login, registration or guest discovery in Authorize.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  security: [{ bearer: [] }],
  paths: {
    "/auth/register": {
      post: operation(
        "Create a customer and session",
        { ...publicAccess, ...body({ ...credentials, name: string }) },
        201,
      ),
    },
    "/auth/login": {
      post: operation("Create a session", {
        ...publicAccess,
        ...body(credentials),
      }),
    },
    "/auth/logout": { post: operation("Revoke the current session", {}, 204) },
    "/auth/guest": {
      post: operation("Get a read-only catalogue token", publicAccess),
    },
    "/events": {
      get: operation("List upcoming events"),
      post: operation(
        "Admin • Create event",
        body({ ...event, seats: { type: "integer", minimum: 0 } }, [
          "code",
          "name",
          "venue",
          "category",
          "date",
          "price",
          "seats",
        ]),
        201,
      ),
    },
    "/events/search": {
      get: operation("Filter upcoming events", {
        parameters: [
          "q",
          "name",
          "venue",
          "category",
          "from",
          "to",
          "minPrice",
          "maxPrice",
          "page",
          "limit",
        ].map((name) => ({
          name,
          in: "query",
          schema:
            name === "page" || name === "limit"
              ? positive
              : name.endsWith("Price")
                ? { type: "number" }
                : name === "from" || name === "to"
                  ? event.date
                  : string,
        })),
      }),
    },
    "/events/{id}": {
      parameters: [id],
      get: operation("Event details"),
      put: operation("Admin • Update event details", body(event, [])),
      delete: operation(
        "Admin • Remove event without confirmed tickets",
        {},
        204,
      ),
    },
    "/events/{id}/add-seats": {
      parameters: [id],
      post: operation("Admin • Increase capacity", body({ seats: positive })),
    },
    "/events/{id}/book": {
      parameters: [id],
      post: {
        ...operation("Reserve tickets", {
          ...body({ tickets: positive, expectedPrice: event.price }, [
            "tickets",
          ]),
          parameters: [
            { in: "header", name: "Idempotency-Key", schema: string },
          ],
        }),
        responses: {
          200: { description: "Replayed booking" },
          201: { description: "New booking" },
          409: { description: "State conflict" },
          default: { description: "Invalid request or login required" },
        },
      },
    },
    "/bookings/me": { get: operation("List my bookings") },
    "/bookings/{id}/cancel": {
      parameters: [id],
      post: operation("Cancel own upcoming reservation"),
    },
    "/admin/overview": { get: operation("Admin • Inventory and bookings") },
    "/events/{id}/bookings": {
      parameters: [id],
      get: operation("Admin • Attendee list"),
    },
    "/tickets/{reference}": {
      get: operation("Verify current validity", {
        ...publicAccess,
        parameters: [
          {
            name: "reference",
            in: "path",
            required: true,
            schema: { ...string, format: "uuid" },
          },
        ],
      }),
    },
  },
};
export function docs(app: Express) {
  app.get("/openapi.json", (_, res) => {
    res.json(specification);
  });
  app.use("/docs", swagger.serve, swagger.setup(specification));
}
