const { withDangerousMod, withProjectBuildGradle } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

// Stripe sait aussi ajouter une carte à Google Wallet, avec un module privé de Google (tapandpay) introuvable
// pour le public. L'application ne s'en sert pas : on l'exclut, sinon la fabrication Android s'arrête.
const GRADLE = `
// e-team : module privé de Google, inutile ici (voir plugins/stripe-android.js)
subprojects { p ->
  if (p.name == "stripe_stripe-react-native") {
    p.configurations.configureEach { exclude group: "com.google.android.gms", module: "play-services-tapandpay" }
  }
}
`;
const RULE = "-dontwarn com.stripe.android.pushProvisioning.**";

module.exports = (config) => {
  config = withProjectBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes("play-services-tapandpay")) c.modResults.contents = `${c.modResults.contents.trimEnd()}\n${GRADLE}`;
    return c;
  });
  return withDangerousMod(config, [
    "android",
    (c) => {
      const file = path.join(c.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
      const text = fs.readFileSync(file, "utf8");
      if (!text.includes(RULE)) fs.writeFileSync(file, `${text.trimEnd()}\n\n${RULE}\n`);
      return c;
    },
  ]);
};
