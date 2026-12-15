import { useLayoutEffect, useRef, type ComponentProps } from "react";

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function animateReceipt(dialog: HTMLDialogElement) {
  if (reducedMotion()) return;
  const origin = document.getElementById("spark")!.getBoundingClientRect();
  const star = dialog.querySelector(".star")!;
  const target = star.getBoundingClientRect();
  const dx = origin.left + origin.width / 2 - target.left - target.width / 2;
  const dy = origin.top + origin.height / 2 - target.top - target.height / 2;
  const easing = "cubic-bezier(.22,.8,.2,1)";
  star.animate(
    [
      {
        transform: `translate(${dx}px,${dy}px) scale(${origin.width / target.width})`,
      },
      { transform: "none" },
    ],
    { duration: 1400, easing },
  );
  dialog.querySelectorAll("h2,.rule,.sub,.panel").forEach((element, i) => {
    element.animate(
      [
        { opacity: 0, transform: "translateY(22px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 1100, delay: 350 + i * 220, easing, fill: "backwards" },
    );
  });
}

type Props = Omit<ComponentProps<"dialog">, "open"> & {
  active: boolean;
  dismiss: () => void;
};

export function Dialog({ active, dismiss, ...props }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (active) {
      dialog.classList.remove("leaving");
      if (!dialog.open) {
        dialog.showModal();
        dialog
          .querySelector<HTMLElement>("h2, #lyes")
          ?.focus({ preventScroll: true });
        if (dialog.id === "heard") animateReceipt(dialog);
      }
    } else if (dialog.open) {
      if (reducedMotion() || dialog.id === "lc") {
        dialog.close();
        return;
      }
      dialog.classList.add("leaving");
      const timer = setTimeout(() => dialog.close(), 450);
      return () => clearTimeout(timer);
    }
  }, [active]);

  return (
    <dialog
      {...props}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    />
  );
}
