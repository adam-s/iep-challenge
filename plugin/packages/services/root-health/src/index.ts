/**
 * @plugin/service-root-health — `/healthz`-style health summary.
 *
 * Backstage's Root Health service is root-scoped (not plugin-scoped)
 * and surfaces "is the backend up?". The framework's version mirrors
 * that shape but with one addition: any plugin can register a named
 * readiness check, and the host's HealthChecker aggregates them into
 * a single HealthReport.
 *
 * Checks return ok / degraded / fail with a short message; the
 * report's overall status is the worst of the included checks.
 *
 * Phase 1 of Tranche 1 ships the service. The /healthz route in
 * apps/host calls `health.check()` and serializes the report to JSON.
 */

export type HealthStatus = "ok" | "degraded" | "fail";

export interface CheckResult {
  readonly status: HealthStatus;
  readonly message?: string;
}

export type HealthCheckFn = () => Promise<CheckResult> | CheckResult;

export interface HealthReport {
  readonly status: HealthStatus;
  readonly checks: Readonly<Record<string, CheckResult>>;
  readonly at: string;
}

/**
 * Aggregates named health checks into a single status report. The
 * host instantiates one HealthChecker per process; plugins register
 * checks during their activate() via the host's composition root.
 */
export class HealthChecker {
  readonly #checks = new Map<string, HealthCheckFn>();
  /** Always-on baseline check so an empty registry still reports ok. */
  static readonly #SELF_CHECK = "self";

  constructor() {
    this.register(HealthChecker.#SELF_CHECK, () => ({ status: "ok" }));
  }

  register(name: string, check: HealthCheckFn): void {
    if (this.#checks.has(name)) {
      throw new Error(
        `HealthChecker: duplicate health check "${name}" — every check name must be unique`,
      );
    }
    this.#checks.set(name, check);
  }

  unregister(name: string): void {
    this.#checks.delete(name);
  }

  names(): readonly string[] {
    return [...this.#checks.keys()];
  }

  async check(): Promise<HealthReport> {
    const checks: Record<string, CheckResult> = {};
    let worst: HealthStatus = "ok";
    for (const [name, fn] of this.#checks) {
      let result: CheckResult;
      try {
        result = await fn();
      } catch (err) {
        result = {
          status: "fail",
          message: err instanceof Error ? err.message : String(err),
        };
      }
      checks[name] = result;
      worst = combineStatus(worst, result.status);
    }
    return {
      status: worst,
      checks,
      at: new Date().toISOString(),
    };
  }
}

function combineStatus(a: HealthStatus, b: HealthStatus): HealthStatus {
  if (a === "fail" || b === "fail") return "fail";
  if (a === "degraded" || b === "degraded") return "degraded";
  return "ok";
}
