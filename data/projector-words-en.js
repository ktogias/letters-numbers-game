// SPDX-License-Identifier: MIT
/*
 * Hand-selected, child-friendly English words for projector suggestions.
 * New classroom-friendly forms should be checked against words-en.js.
 */
(function (root) {
  "use strict";
  const common = `
    apple apples banana bananas orange oranges lemon lemons grape grapes pear pears
    peach peaches plum plums melon melons berry berries cherry cherries fig figs
    bread cheese milk water juice tea soup rice beans carrot carrots potato potatoes
    tomato tomatoes pasta salad fruit egg eggs cake cakes honey sugar salt pepper
    tree trees leaf leaves flower flowers grass garden gardens seed seeds root roots
    forest forests branch branches wood woods field fields hill hills mountain river
    rivers lake lakes sea ocean beach beaches sand stone stones rock rocks earth
    planet planets star stars moon sun cloud clouds rain snow wind storm storms
    rainbow sky weather summer winter spring autumn season seasons
    dog dogs cat cats bird birds duck ducks hen hens cow cows horse horses sheep
    goat goats pig pigs rabbit rabbits mouse mice frog frogs turtle turtles fish
    shark sharks whale whales dolphin dolphins bear bears lion lions tiger tigers
    elephant giraffe zebra monkey monkeys panda pandas eagle eagles owl owls
    bee bees ant ants butterfly spider spiders snail snails worm worms
    school schools class classes teacher teachers student students child children
    boy boys girl girls friend friends family families mother father sister brother
    baby babies parent parents cousin cousins uncle aunt people person persons
    home homes house houses room rooms kitchen kitchens door doors window windows
    floor floors wall walls lamp lamps table tables chair chairs desk desks bed beds
    book books page pages paper pencil pencils pen pens ruler rulers eraser erasers
    lesson lessons story stories word words letter letters number numbers count
    answer answers question questions game games team teams score scores round rounds
    ball balls sport sports race races winner winners player players play plays
    run runs running ran walk walks walking walked jump jumps jumping jumped
    swim swims swimming swam ride rides riding rode draw draws drawing drew
    sing sings singing sang dance dances dancing danced read reads reading
    write writes writing wrote learn learns learning learned teach teaches taught
    help helps helping helped build builds building built make makes making made
    eat eats eating ate drink drinks drinking drank sleep sleeps sleeping slept
    talk talks talking talked speak speaks speaking spoke listen listens listening
    think thinks thinking thought feel feels feeling felt see sees seeing saw
    hear hears hearing heard smell smells touch touches taste tastes
    happy sad angry tired hungry thirsty kind gentle brave clever quiet loud
    small smaller smallest big bigger biggest tall taller tallest short shorter
    long longer longest fast faster fastest slow slower slowest young younger
    old older oldest new newer newest clean cleaner dirty warm warmer cold colder
    bright darker light dark black white red green blue yellow purple pink brown
    circle circles square squares triangle rectangle shape shapes corner corners
    line lines point points angle angles center middle side sides top bottom
    one two three four five six seven eight nine ten eleven twelve twenty
    add adds adding added plus minus total totals sum sums equal equals double
    half halves whole parts pair pairs group groups class classes pattern patterns
    train trains bus buses car cars boat boats ship ships plane planes bike bikes
    road roads street streets path paths bridge bridges town towns city cities
    island islands country countries world map maps park parks shop shops
    coat coats shirt shirts dress dresses shoes socks hat hats bag bags belt belts
    watch watches clock clocks time times day days night nights morning afternoon
    evening week weeks month months year years today tomorrow yesterday minute
    second hour hours early late before after first last next near far left right
    music song songs piano guitar drum drums flute notes sound sounds voice voices
    art picture pictures paint paints painting color colors brush brushes
    circle square heart smile smiles laugh laughs love likes hope hopes wish wishes
    open opens opened close closes closed find finds found give gives gave
    take takes took bring brings brought carry carries carried move moves moved
    stand stands stood sit sits sat stop stops stopped start starts started finish
    red blue yellow green white black orange pink brown purple silver gold
  `.trim().split(/\s+/);
  const explained = {
    habitat: "The natural home of a plant or animal.",
    orbit: "The path of one object around another in space.",
    prism: "A solid shape with matching ends and flat sides.",
    fossil: "A preserved trace of an ancient plant or animal.",
    compass: "A tool for finding directions.",
    glacier: "A large mass of ice that moves slowly.",
    rhythm: "A repeated pattern of sounds or movements.",
    triangle: "A flat shape with three straight sides.",
    horizon: "The line where the sky and land or sea seem to meet.",
  };
  const deduplicated = [...new Set(common)].filter((word) => !Object.hasOwn(explained, word));
  const list = Object.freeze({ common: Object.freeze(deduplicated), explained: Object.freeze(explained) });
  if (typeof module === "object" && module.exports) {
    module.exports = list;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.projectorWordsEn = list;
  }
})(typeof self !== "undefined" ? self : this);
