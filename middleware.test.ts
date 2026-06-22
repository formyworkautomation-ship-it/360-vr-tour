import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { middleware } from "./middleware";
import { NextRequest } from "next/server";

function createRequest(method: string, path: string): NextRequest {
  const url = new URL(path, "http://localhost:3000");
  return new NextRequest(url, { method });
}

describe("middleware", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    vi.stubEnv("NODE_ENV", originalEnv!);
  });

  describe("in development mode", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "development");
    });

    it("allows POST requests to API routes", () => {
      const req = createRequest("POST", "/api/add-hotspot");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });

    it("allows DELETE requests to API routes", () => {
      const req = createRequest("DELETE", "/api/delete-hotspot");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });

    it("allows PUT requests to API routes", () => {
      const req = createRequest("PUT", "/api/update-hotspot");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });

    it("allows PATCH requests to API routes", () => {
      const req = createRequest("PATCH", "/api/update-scene-name");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });
  });

  describe("in production mode", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
    });

    it("blocks POST requests to API routes with 401", () => {
      const req = createRequest("POST", "/api/add-hotspot");
      const res = middleware(req);
      expect(res.status).toBe(401);
    });

    it("blocks DELETE requests to API routes with 401", () => {
      const req = createRequest("DELETE", "/api/delete-hotspot");
      const res = middleware(req);
      expect(res.status).toBe(401);
    });

    it("blocks PUT requests to API routes with 401", () => {
      const req = createRequest("PUT", "/api/update-hotspot");
      const res = middleware(req);
      expect(res.status).toBe(401);
    });

    it("blocks PATCH requests to API routes with 401", () => {
      const req = createRequest("PATCH", "/api/update-scene-name");
      const res = middleware(req);
      expect(res.status).toBe(401);
    });

    it("returns error JSON body on blocked requests", async () => {
      const req = createRequest("POST", "/api/add-hotspot");
      const res = middleware(req);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
    });
  });

  describe("GET requests", () => {
    it("allows GET requests to API routes in production", () => {
      vi.stubEnv("NODE_ENV", "production");
      const req = createRequest("GET", "/api/icons");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });

    it("allows GET requests to API routes in development", () => {
      vi.stubEnv("NODE_ENV", "development");
      const req = createRequest("GET", "/api/icons");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });
  });

  describe("non-API routes", () => {
    it("allows POST requests to non-API routes in production", () => {
      vi.stubEnv("NODE_ENV", "production");
      const req = createRequest("POST", "/some-page");
      const res = middleware(req);
      expect(res.status).not.toBe(401);
    });
  });
});
