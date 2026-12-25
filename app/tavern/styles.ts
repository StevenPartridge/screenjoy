import css from "./style.css?raw";
import "./fonts.css";

export const styles = css
  .replaceAll("@hearth@", new URL("./assets/hearth.webp", import.meta.url).href)
  .replaceAll("@regulars@", new URL("./assets/regulars.webp", import.meta.url).href);
