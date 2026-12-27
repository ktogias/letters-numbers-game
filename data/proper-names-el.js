// SPDX-License-Identifier: MIT
/* Non-exhaustive hand-selected examples of public proper names, for optional play.
 * A judge may admit other single-token names in the proper-name mode.
 * These are names of people, geography, mythology and astronomy, not pupil data.
 */
(function (root) {
  "use strict";
  const names = "ΑΘΗΝΑ\nΑΘΩΣ\nΑΙΓΥΠΤΟΣ\nΑΙΤΝΑ\nΑΛΒΑΝΙΑ\nΑΛΕΞΑΝΔΡΑ\nΑΛΕΞΑΝΔΡΟΣ\nΑΛΠΕΙΣ\nΑΛΦΕΙΟΣ\nΑΜΑΖΟΝΙΟΣ\nΑΜΕΡΙΚΗ\nΑΝΑΣΤΑΣΙΑ\nΑΝΔΕΙΣ\nΑΝΔΡΕΑΣ\nΑΝΔΡΟΣ\nΑΝΝΑ\nΑΝΤΑΡΚΤΙΚΗ\nΑΡΓΕΝΤΙΝΗ\nΑΡΓΟΣ\nΑΡΗΣ\nΑΣΙΑ\nΑΥΣΤΡΑΛΙΑ\nΑΥΣΤΡΙΑ\nΑΦΡΙΚΗ\nΑΧΕΛΩΟΣ\nΒΕΛΓΙΟ\nΒΕΡΟΛΙΝΟ\nΒΙΕΝΝΗ\nΒΟΛΟΣ\nΒΟΥΛΓΑΡΙΑ\nΒΡΑΖΙΛΙΑ\nΓΑΛΛΙΑ\nΓΕΡΜΑΝΙΑ\nΓΙΑΝΝΗΣ\nΓΙΩΡΓΟΣ\nΔΑΝΙΑ\nΔΗΜΗΤΡΑ\nΔΟΥΝΑΒΗΣ\nΔΡΑΜΑ\nΕΒΕΡΕΣΤ\nΕΒΡΟΣ\nΕΛΒΕΤΙΑ\nΕΛΕΝΗ\nΕΛΙΚΩΝΑΣ\nΕΛΛΑΔΑ\nΕΥΡΩΠΗ\nΖΑΚΥΝΘΟΣ\nΗΡΑΚΛΕΙΟ\nΘΑΣΟΣ\nΙΑΠΩΝΙΑ\nΙΘΑΚΗ\nΙΜΑΛΑΙΑ\nΙΝΔΙΑ\nΙΡΑΚ\nΙΡΑΝ\nΙΣΛΑΝΔΙΑ\nΙΣΠΑΝΙΑ\nΙΤΑΛΙΑ\nΙΩΑΝΝΑ\nΙΩΑΝΝΙΝΑ\nΚΑΒΑΛΑ\nΚΑΙΡΟ\nΚΑΝΑΔΑΣ\nΚΑΤΕΡΙΝΑ\nΚΕΝΥΑ\nΚΕΡΚΥΡΑ\nΚΙΝΑ\nΚΟΖΑΝΗ\nΚΟΡΙΝΘΟΣ\nΚΡΗΤΗ\nΚΡΟΑΤΙΑ\nΚΥΠΡΟΣ\nΚΩΣ\nΚΩΣΤΑΣ\nΛΑΜΙΑ\nΛΑΡΙΣΑ\nΛΕΣΒΟΣ\nΛΗΜΝΟΣ\nΛΙΣΑΒΟΝΑ\nΛΟΝΔΙΝΟ\nΜΑΔΡΙΤΗ\nΜΑΙΝΑΛΟ\nΜΑΡΙΑ\nΜΑΡΙΟΣ\nΜΑΡΟΚΟ\nΜΕΞΙΚΟ\nΜΥΚΟΝΟΣ\nΜΥΤΙΛΗΝΗ\nΝΑΞΟΣ\nΝΕΙΛΟΣ\nΝΕΠΑΛ\nΝΙΚΗ\nΝΙΚΟΣ\nΝΟΡΒΗΓΙΑ\nΟΛΛΑΝΔΙΑ\nΟΛΥΜΠΟΣ\nΟΡΕΣΤΗΣ\nΟΣΛΟ\nΟΥΚΡΑΝΙΑ\nΠΑΡΙΣΙ\nΠΑΡΝΑΣΣΟΣ\nΠΑΡΝΗΘΑ\nΠΑΡΟΣ\nΠΑΤΡΑ\nΠΑΥΛΟΣ\nΠΕΙΡΑΙΑΣ\nΠΕΚΙΝΟ\nΠΕΡΟΥ\nΠΕΤΡΟΣ\nΠΗΛΙΟ\nΠΗΝΕΙΟΣ\nΠΙΝΔΟΣ\nΠΟΛΩΝΙΑ\nΠΟΡΤΟΓΑΛΙΑ\nΠΡΑΓΑ\nΠΥΡΓΟΣ\nΡΕΘΥΜΝΟ\nΡΗΝΟΣ\nΡΟΔΟΣ\nΡΟΥΜΑΝΙΑ\nΡΩΜΗ\nΡΩΣΙΑ\nΣΑΜΟΣ\nΣΕΡΒΙΑ\nΣΕΡΡΕΣ\nΣΗΚΟΥΑΝΑΣ\nΣΚΙΑΘΟΣ\nΣΟΥΗΔΙΑ\nΣΟΦΙΑ\nΣΠΑΡΤΗ\nΣΥΡΙΑ\nΣΥΡΟΣ\nΤΑΙΛΑΝΔΗ\nΤΑΜΕΣΗΣ\nΤΑΥΓΕΤΟΣ\nΤΗΝΟΣ\nΤΟΚΙΟ\nΤΟΥΡΚΙΑ\nΤΥΝΗΣΙΑ\nΥΜΗΤΤΟΣ\nΦΙΝΛΑΝΔΙΑ\nΧΑΝΙΑ\nΧΙΛΗ\nΧΙΟΣ\nΧΡΗΣΤΟΣ\nΩΚΕΑΝΙΑ";
  if (typeof module === "object" && module.exports) {
    module.exports = names;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.properNamesEl = names;
  }
})(typeof self !== "undefined" ? self : this);
