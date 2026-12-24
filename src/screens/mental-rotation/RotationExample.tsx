import { useT } from "../../i18n/index.ts";
import { ROTATION_EXAMPLE } from "../top/examples.ts";
import { CubeFigure } from "./figures.tsx";
import styles from "./mental-rotation.module.css";

/**
 * The example of the task: the model figure, the same figure turned, and its
 * mirror image, each named. The figure is made for the explanation; it is in
 * neither practice nor the test.
 */
export function RotationExample() {
  const t = useT();
  const { cubes, target, turned, mirrored } = ROTATION_EXAMPLE;
  const figures = [
    { key: "target", angle: target, mirror: false, label: t("guide.example.rotation.target") },
    { key: "turned", angle: turned, mirror: false, label: t("guide.example.rotation.turned") },
    { key: "mirrored", angle: mirrored, mirror: true, label: t("guide.example.rotation.mirrored") },
  ];
  return (
    <ul className={styles.example}>
      {figures.map((f) => (
        <li key={f.key} className={f.key === "target" ? styles.exampleTarget : undefined} data-rotation={f.key}>
          <CubeFigure cubes={cubes} angle={f.angle} mirrored={f.mirror} label={f.label} />
          <span aria-hidden="true">{f.label}</span>
        </li>
      ))}
    </ul>
  );
}
