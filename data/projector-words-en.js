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
    half halves whole parts pair pairs group groups pattern patterns
    train trains bus buses car cars boat boats ship ships plane planes bike bikes
    road roads street streets path paths bridge bridges town towns city cities
    island islands country countries world map maps park parks shop shops
    coat coats shirt shirts dress dresses shoes socks hat hats bag bags belt belts
    watch watches clock clocks time times day days night nights morning afternoon
    evening week weeks month months year years today tomorrow yesterday minute
    second hour hours early late before after first last next near far left right
    music song songs piano guitar drum drums flute notes sound sounds voice voices
    art picture pictures paint paints painting color colors brush brushes
    heart smile smiles laugh laughs love likes hope hopes wish wishes
    open opens opened close closes closed find finds found give gives gave
    take takes took bring brings brought carry carries carried move moves moved
    stand stands stood sit sits sat stop stops stopped start starts started finish
    silver gold
    act acts age ages aid aids aim aims air airs all ally allies am an and any
    ape apes apt arch arches arm arms ash ashes ask asks awe awed axe axes
    bad bake baked bakes baking bald band bands bang bangs bank banks
    bark barks barn barns base bases bash bat bats bath baths bay bays beam beams bean
    beef beet beets beg begs bell bells bend bends bent best bet bets bib bibs bid bids
    bin bins bind binds bit bits bite bites blip blob blobs blow blows blew blot blots
    boil boils boiled bold bolt bolts bond bonds bone bones boom booms boot boots
    bore bores bored born boss both bout bow bows bowl bowls box boxes brim brims
    buck bucks bud buds bug bugs bulb bulbs bulk bun buns bump bumps bunk bunks burn burns
    burrow bush bushes bust busy but buzz byte bytes
    cab cabs cabin cabins cafe cafes calf calves calm calms cam cams camp camps can cans cane canes
    cap caps cape capes carp carps cart carts case cases cash cast casts cave caves
    cell cells cent cents chain chains chalk charm chat chats cheek cheeks cheer cheers
    chin chins chip chips chop chops chord chords clam clams clan clans clay cleat cleats clue clues
    cob cobs cod coil coils coin coins colds colt colts comb combs come comes cone cones
    cool cooler coolest cope copes copy copies cord cords core cores cork corks corn cost costs
    cot cots cough coughs cove coves crab crabs craft crafts crane cranes crawl crawls
    crew crews crib cribs crop crops crow crows cub cubs cube cubes cue cues cuff cuffs cup cups
    curb curbs curl curls curve curves cut cuts cycle cycles
    dab dabs dad dads dam dams damp dare dares dart darts dash dashes dawn dawns
    daze deal deals dealt dear deck decks deep deer den dens dent dents dew dial dials dice
    dig digs dug dill dim dine dines dip dips disc discs dish dishes dive dives dock docks doe does
    doll dolls dome domes done dot dots down drag drags drip drips drop drops dry dryer
    dual dub dubs due dull dune dunes dusk dust duty duties dwarf dwarfs dye dyes
    each ear ears earn earns ease east echo echoes edge edges edit edits eel eels elf elves
    elk elm elms end ends era eras eve even ever every exit exits eye eyes
    face faces fact facts fade fades fail fails fair fairy fairies fake fall falls fame fang fangs
    fan fans farm farms fat fate fates fax faxes fear fears feat feats fed fee fees
    feed feeds fell fern ferns fetch few fib fibs file files fill fills film films fin fins
    fine finer finest fir firs fire fires firm fit fits fizz flag flags flap flaps flat flats
    flea fleas fled flew flip flips flit flits flop flops flow flows foam fold folds folk folks
    fond font fonts food foot ford fords fore fork forks form forms fort forts foul fowl
    fox foxes free freed fret frets from frost fry fries fuel fuels full fun fund funds
    fuse fuses fuzz
    gag gags gain gains gale gales gap gaps gape gapes gas gate gates gaze gazes
    gear gears geek geeks gel gels gem gems gene genes gift gifts gild
    glad glass glasses glee glen glens glow glows glue glues goal goals goes golf gone
    gong gongs good gown gowns grab grabs gram grams grand grant grants grate grates
    gray grey great grid grids grin grins grip grips grit grits groom grows grown grub grubs
    gull gulls gulp gulps gum gums gust gusts gut guts gym gyms
    hail hall halls halt halts ham hams hand hands hang hangs harp harps hash haste hatch
    haul hauls hawk hawks hay hazel haze heal heals heap heaps heat heats heel heels heir heirs
    helm helms herb herbs herd herds here hero heroes hey hide hides high hike hikes
    hilt hilts hind hinge hinges hint hints hip hips hire hires hiss hive hives hoe hoes
    hold holds hole holes holly hood hoods hoof hooves hook hooks hoop hoops hoot hoots hop hops horn horns
    hose hoses host hosts hot hotel hound hounds howl howls hub hubs huff huffs hug hugs huge hull hulls
    hum hums hung hunt hunts hush hut huts hymn hymns
    ice ices icy idea ideas idle idol idols inch inches ink inks inn inns input iron irons isle isles item items
    jab jabs jade jag jags jail jails jam jams jar jars jaw jaws jay jays jazz jean jeans jeep jeeps
    jet jets jewel jewels jig jigs job jobs jog jogs join joins joint joints joke jokes jolt jolts joy joys
    judge judges jug jugs judo just jut juts
    keen keel keep keeps kelp kept kernel key keys kick kicks kid kids kiln kilns kilt kilts
    king kings kink kinks kiss kisses kit kits kite kites kiwi kiwis knee knees knit knits knob knobs knot knots
    lace laces lack lacks lad lads lady ladies lag lags laid lain lair lairs lama lane lanes lap laps lark larks
    lash lashes later latex lava lawn lawns lazy lead leads lean leans leap leaps lease leash
    leashes least led leek leeks lend lends lens lent less lest let lets level
    lever levers lid lids lie lies lied lift lifts lilac limb limbs lime limes limpet limp limps lint lip lips
    list lists lit live lives loaf loaves loan loans lob lobs lobe lobes lock locks lodge lodges loft lofts
    log logs logic lone look looks loom looms loop loops loot loose lore lose lost lot lots
    luck lucky lull lulls lump lumps lung lungs lure lures lush lute lutes lynx
    mad maid maids mail mails main mall malls mane manes many mare mares mark marks marsh mash
    mask masks mast masts mat mats mate mates math maths maze mazes meal meals mean means meat meats meek melt melts
    mend mends menu menus mere merge mesh mess met meter meters metre metres mild mile miles mill mills mime mimes mind minds
    mine mines mink minks mint mints mist mists mitt mitts moan moans moat moats mob mobs mock mode modes mold molds
    mole moles molt molts mood moods moo moos moor moors moose mop mops more morn moss most moth moths mould moulds mount mounts
    mow mows much muck mule mules mull mum mums munch must mute mutes myth myths
    nail nails name names nap naps nape navel navy neat neck necks need needs nest nests net nets news
    nib nibs nice niche nick nicks nigh nil nip nips nod nods node nodes none nook nooks noon norm norms nose noses
    note noun nouns now numb nun nuns nut nuts
    oak oaks oar oars oat oats obey obeys odd odds ode odes odor odors odour odours off often oil oils oiled olive olives
    omen omens omit omits once only onto opal opera orca orcas ore ores organ organs outer oval ovals oven ovens
    over owed owes owing owns oxide
    pace paces pack packs pact pacts pad pads paid pail pails pain pains pale paler pall palm palms pan pans
    pane panes pang pangs pant pants pap part pass past pate pave paw paws pawn pawns pay pays pea peas peak peaks
    peal peals peel peels peep peeps peer peers peg pegs perk perks pest pests pet pets pew pews phew pick picks
    pie pies pier piers pile piles pill pills pin pins pine pines ping pings pint pints pipe pipes pit pits pivot plan plans
    plank planks plant plod plods plot plots plow plows pluck plug plugs plume plumes ply pod pods poem poems poet poets
    pole poles poll polls polo pond ponds pony ponies pool pools pop pops pore pores port ports pose poses post posts pot pots pout pouts
    pram prams prey print prints prod prods prop props prose proud puck pucks puff puffs pull pulls pulp pump pumps pun puns punt punts
    puny pup pups pupil pupils pure purr purrs purse purses push pushes put puts putt putts
    quad quads quail quails quake quakes quay quays queen queens quest quests queue queues quick quill quills quilt quilts quit quits quiz quote quotes
    rack racks raft rafts rag rags rail rails rake rakes ram rams ramp ramps rang rank ranks rap raps rare rash rasp rasps rat rats rate rates rave raves ray rays
    reap reaps rear rears reef reefs reel reels ref refs rein reins rent rents rest rests rich ridge ridges
    rig rigs rim rims rind rinds ring rings rink rinks riot ripe ripen ripens rip rips rise rises risk risks rite rites roam roams roar roars robe robes
    rod rods role roles roll rolls romp romps roof roofs rook rooks rope ropes rosy rot rots
    row rows rub rubs ruby rude rue rues rug rugs rule rules rump rune runes rung rungs rush rushes rust rusts rye
    sack sacks safe safer sage sail sails sake sale sales same sane sank sap saps sash sashes satin save saves saws sax says
    scab scale scales scan scans scar scars scarf scarves scene scenes scoop scoops scout scouts seam seams seat seats seek seeks seep seeps seer seen self selves
    sell sells send sends sent set sets sew sews sewn shade shades shake shakes shale shall shard shards sharp shave sheaf sheaves shed sheds sheen sheer
    shelf shelves shell shells shift shifts shin shins shine shines shoe shone shook shoot shoots shore shores shot shots show shows shown shred shreds shrub shrubs
    shut shuts shy sick sift sifts sigh sighs silk silks sill sills silt sink sinks sip sips site sites size sizes skate skates ski skis skid skids skim skims skin skins skip skips
    slab slabs slack slam slams slant slate slates sled sleds sleek sleet slick slide slides slim slime sling slings slip slips slit slits slows slug slugs slum slums
    smack smacks smart smear smears smoke smokes smug snack snacks snap snaps snug soak soaks soap soaps soar soars sob sobs sock soda sodas soft soil soils sold sole soles
    some soot sore sorest sort sorts soul souls soups sour sown sow sows span spans spare spares spark sparks spawn speck specks speed speeds spell spells spend spent spice spices spill spills
    spin spins spit spits split splits spool spools spoon spoons spot spots sprig sprigs spur spurs spy spies squat squats squid squids stag stags stage stages stair stairs stake stakes
    stale stalk stalks stall stalls stamp stamps stark state states stay stays stead steak steaks steam steams steed steeds steep step steps stew stews stick sticks stiff
    stile still sting stings stink stinks stir stirs stock stocks stool stools stoop stoops store stores stout stove stoves strap straps straw straws strut struts stub stubs study
    stuff stump stumps stun stuns stunt stunts style styles suit suits sulk sulks sunk sure surf surfs swap swaps swat swats sway sways swan swans sweet swell swells swift swifts swoop swoops swum swung syrup
    tab tabs tack tacks tact tag tags tail tails tale tales tame tames tang tank tanks tap taps tape tapes tar tars tart tarts task tasks taxi taxis teak tear tears tease teases teal
    teem teems teen teens tell tells tens tend tends tent tents term terms test tests text texts than that thaw thaws them then they thick thin thins thing things this those thud thuds
    thus tick ticks tide tides tidy tied tier tiers tile tiles till tills tilt tilts tint tints tiny tip tips tire tires toad toads toast toasts toes toil toils told toll tolls tomb tombs tone tones tong tongs tool tools
    toot toots tops tore torn toss tosses tote totes tour tours tow tows toy toys trace traces track tracks tract tracts trail trails trait traits tram trams trap traps tray trays
    tread treads treat treats trek treks trend trends triad triads trick tricks trim trims trio trios trip trips trot trots trout truce truck trucks true trunk trunks trust trusts truth truths tub tubs tube tubes tuck tucks
    tuft tufts tug tugs tulip tulips tune tunes turf turfs turn turns tusk tusks twig twigs twin twins twine twines twist twists twirl twirls type types tyre tyres
    undo undoes unit units unto upon urge urges urn urns used user users uses usher ushers utter utters
    vale vales valve valves vane vanes vans vary vase vases vast vault vaults veer veers veil veils vein veins vent vents verb verbs verge verges verse verses vest vests veto vetoes vex vexes vial vials vice vices vine vines
    visa visas vise vises visit visits vista vistas vivid vocal vocals void voids volt volts vote votes vow vows
    wade wades wafer wafers wag wags wage wages wail wails waist waists wait waits wake wakes wand wands wane wanes want wants ward wards warms warn warns warp warps wart warts wash washes wasp wasps waste wastes
    watt watts wave waves wax waxes ways wean weans wear wears web webs weed weeds weep weeps weld welds well wells went were west wet wets wheat wheel wheels when whiff whiffs whim whims whip whips whirl whirls whisk whisks whites whiz wick wicks wide wider widest width widths wild wilds will wills wilt wilts winds wing wings wink winks wipe wipes wire wires wise wiser wisp wisps wit wits wove woven wrap wraps wren wrens
    yard yards yarn yarns yawn yawns yeast yell yells yeti yoke yokes yolk yolks youth youths zest zinc zing zings zip zips zone zones zoo zoos
    colour colours coloured colouring greys centre centres centred favourite favourites neighbour neighbours
    theatre theatres organise organises organised organising litre litres flavour flavours
    savour savoury honour honours humour humours aeroplane aeroplanes programme programmes learnt spelt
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
