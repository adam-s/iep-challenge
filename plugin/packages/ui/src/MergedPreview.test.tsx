// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Op } from "@plugin/core";
import { MergedPreview, type PreviewLike } from "./MergedPreview.js";

afterEach(() => {
  cleanup();
});

function makeFakePreview(value: unknown, modifiedLayers: string[] = []): PreviewLike {
  return {
    merged: { value },
    modifiedLayers: new Map(modifiedLayers.map((l) => [l, {}])),
  };
}

describe("MergedPreview", () => {
  it("renders the merged value as JSON after preview resolves", async () => {
    const previewFn = vi.fn().mockResolvedValue(
      makeFakePreview({ gates: [{ id: "OBL-007", severity: "block" }] }),
    );
    render(<MergedPreview ops={[]} previewFn={previewFn} debounceMs={0} />);
    await waitFor(() => {
      expect(screen.getByText(/OBL-007/)).toBeTruthy();
    });
  });

  it("shows pending while waiting", () => {
    const previewFn = vi.fn().mockReturnValue(new Promise(() => {})); // never resolves
    render(<MergedPreview ops={[]} previewFn={previewFn} debounceMs={0} />);
    expect(screen.getByText(/computing preview/i)).toBeTruthy();
  });

  it("re-runs previewFn when ops change", async () => {
    const previewFn = vi.fn().mockResolvedValue(makeFakePreview({ a: 1 }));
    const { rerender } = render(
      <MergedPreview ops={[]} previewFn={previewFn} debounceMs={0} />,
    );
    await waitFor(() => expect(previewFn).toHaveBeenCalledTimes(1));

    const op: Op = { op: "set", layer: "L", path: ["x"], value: 1 };
    rerender(
      <MergedPreview ops={[op]} previewFn={previewFn} debounceMs={0} />,
    );
    await waitFor(() => expect(previewFn).toHaveBeenCalledTimes(2));
  });

  it("renders an error if previewFn rejects", async () => {
    const previewFn = vi.fn().mockRejectedValue(new Error("merge failed"));
    render(<MergedPreview ops={[]} previewFn={previewFn} debounceMs={0} />);
    await waitFor(() => {
      expect(screen.getByText(/merge failed/i)).toBeTruthy();
    });
  });

  it("shows the modified-layers summary when present", async () => {
    const previewFn = vi
      .fn()
      .mockResolvedValue(makeFakePreview({}, ["federal", "district"]));
    render(<MergedPreview ops={[]} previewFn={previewFn} debounceMs={0} />);
    await waitFor(() => {
      expect(screen.getByText(/2 modified layers/i)).toBeTruthy();
      expect(screen.getByText(/federal, district/)).toBeTruthy();
    });
  });

  it("debounces preview calls (multiple ops changes coalesce)", async () => {
    const previewFn = vi.fn().mockResolvedValue(makeFakePreview({}));
    const { rerender } = render(
      <MergedPreview ops={[]} previewFn={previewFn} debounceMs={50} />,
    );
    // Rapid op changes within debounce window:
    rerender(
      <MergedPreview
        ops={[{ op: "set", layer: "L", path: [], value: 1 }]}
        previewFn={previewFn}
        debounceMs={50}
      />,
    );
    rerender(
      <MergedPreview
        ops={[{ op: "set", layer: "L", path: [], value: 2 }]}
        previewFn={previewFn}
        debounceMs={50}
      />,
    );
    rerender(
      <MergedPreview
        ops={[{ op: "set", layer: "L", path: [], value: 3 }]}
        previewFn={previewFn}
        debounceMs={50}
      />,
    );
    await waitFor(() => expect(previewFn).toHaveBeenCalled());
    // Each rerender starts a new debounced timer. The initial empty-ops
    // call and the last value=3 call should fire; intermediate ones
    // got cancelled by subsequent rerenders. Two calls total.
    expect(previewFn.mock.calls.length).toBeLessThanOrEqual(2);
  });
});
