const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

// La bibliothèque vidéo cite un décodeur AV1 (dav1d) qu'elle ne fournit pas.
// Sans cette règle, l'allègement du code (R8) arrête la fabrication Android. Les autres règles viennent de Daily.
const RULE = "-dontwarn org.webrtc.Dav1dDecoder$Natives";

module.exports = (config) =>
  withDangerousMod(config, [
    "android",
    (c) => {
      const file = path.join(c.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
      const text = fs.readFileSync(file, "utf8");
      if (!text.includes(RULE)) fs.writeFileSync(file, `${text.trimEnd()}\n\n${RULE}\n`);
      return c;
    },
  ]);
