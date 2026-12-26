"use client";
// The sample figure's one interactive piece: loads the sample resume into the
// converter (the tool listens for this event) and scrolls the tool into view.
export function SampleTry({ label, sample, event }: { label: string; sample: string; event: string }): React.ReactElement {
  function trySample() {
    document.dispatchEvent(new CustomEvent(event, { detail: sample }));
    document.getElementById("tool")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return (
    <button type="button" className="quiet-action" data-shipsite-sample onClick={trySample}>
      {label}
    </button>
  );
}
