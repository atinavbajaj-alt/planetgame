const worlds = [
  {
    "name": "Mercury",
    "candy": "Chocolate rock",
    "code": "1332",
    "facts": [
      "I'm the smallest planet. I zoom around the Sun faster than any other planet!",
      "I'm the closest planet to the Sun. Look how big the Sun looks here!",
      "My days get very hot, but my nights are freezing cold!",
      "Space rocks hit me and made big round holes called craters.",
      "How many moons do I have? Zero! I travel without a moon."
    ],
    "source": "https://science.nasa.gov/mercury/facts/"
  },
  {
    "name": "Venus",
    "candy": "Lava drop",
    "code": "3225",
    "facts": [
      "I'm the hottest planet. My thick blanket of air traps heat!",
      "I spin backwards compared with Earth. The Sun comes up in the west here!",
      "I'm almost the same size as Earth. People call us twins!",
      "You can sometimes see me shining bright just after sunset.",
      "I go all the way around the Sun before I finish one slow spin!"
    ],
    "source": "https://science.nasa.gov/venus/venus-facts/"
  },
  {
    "name": "Earth",
    "candy": "Ocean pop",
    "code": "1212",
    "facts": [
      "You're home, Vihaan! Earth looks blue because so much of it is covered in water.",
      "I have one Moon. It travels around me, even while you sleep!",
      "When your side of Earth turns away from the Sun, it's nighttime.",
      "Most of my volcanoes are hiding under the ocean!",
      "One trip around the Sun takes a whole year. That's one birthday to the next!"
    ],
    "source": "https://science.nasa.gov/earth/facts/"
  },
  {
    "name": "Mars",
    "candy": "Strawberry gummy",
    "code": "2413",
    "facts": [
      "See my red dust? The iron in it has turned rusty!",
      "I have two little moons. They're shaped like potatoes!",
      "The biggest volcano in our solar system is right here. It's called Olympus Mons!",
      "Long ago, rivers flowed across my rocky ground.",
      "Sometimes my winds blow so much dust that it hides almost the whole planet!"
    ],
    "source": "https://science.nasa.gov/mars/facts/"
  },
  {
    "name": "Jupiter",
    "candy": "Storm swirl",
    "code": "5527",
    "facts": [
      "I'm the biggest planet! My Great Red Spot is a giant, swirling storm.",
      "See my stripes? They're long bands of clouds blowing in the wind.",
      "I spin faster than any other planet. A day here lasts about ten hours!",
      "My biggest moon is called Ganymede. It's even bigger than Mercury!",
      "I have rings too! They're so dark that they're hard to see."
    ],
    "source": "https://science.nasa.gov/jupiter/jupiter-facts/"
  },
  {
    "name": "Saturn",
    "candy": "Saturn ring",
    "code": "6386",
    "facts": [
      "Look at my rings! They're made of little pieces of ice and rock.",
      "My winds make a shape with six sides. It's called a hexagon!",
      "I'm the second biggest planet. Only Jupiter is bigger!",
      "Some pieces in my rings are tiny as dust. Others are as big as houses!",
      "I have lots of moons. One of them is called Titan."
    ],
    "source": "https://science.nasa.gov/saturn/facts/"
  },
  {
    "name": "Uranus",
    "candy": "Frosty mint",
    "code": "7094",
    "facts": [
      "I'm very cold. I spin on my side like a rolling ball!",
      "I have rings like Saturn. Mine are very faint and hard to spot.",
      "A gas called methane helps give me my blue-green color.",
      "Some of my little moons are made of rock and ice.",
      "I was the first planet people found with a telescope!"
    ],
    "source": "https://science.nasa.gov/uranus/facts/"
  },
  {
    "name": "Neptune",
    "candy": "Blizzard twist",
    "code": "8610",
    "facts": [
      "I'm super cold and blue. No other planet has winds as fast as mine!",
      "Even at lunchtime, the Sun looks dim here. It's very far away!",
      "My biggest moon is called Triton. It has fountains that spray ice!",
      "I have thin rings. In some places, the dust bunches up into little arcs.",
      "A year here lasts as long as a hundred and sixty-five years on Earth!"
    ],
    "source": "https://science.nasa.gov/neptune/neptune-facts/"
  }
].map((world,id)=>({...world,id}));
const scripts = {
  "welcome": "Welcome, Captain Vihaan! Ready for liftoff?",
  "count": "Three, two, one, blast off!",
  "fly": "Use the arrow keys to fly to any planet.",
  "flag": "Press the big space bar to plant your flag!",
  "planted": "There's your flag, Vihaan! Let's open the chest.",
  "takeoff": "Press the space bar to fly again.",
  "sun": "Ooh, that's hot! The Sun is a star. Let's cool off!",
  "treasure": "Here are your space treasures, Captain!",
  "done": "You found all eight candies, Captain Vihaan! What an adventure!",
  "sky": "There's no solid ground here, so we landed on a floating platform.",
  "begin": "Let's find the glowing numbers.",
  "launch": "Off we go!",
  "all": "You can fly to any planet. Press the space bar when you get close.",
  "how": "Use the arrow keys to fly. Press the space bar to land, and press it again to plant your flag. Find the glowing numbers to open the chest.",
  "candy0": "You found the chocolate rock!",
  "name0": "Mercury!",
  "candy1": "You found the lava drop!",
  "name1": "Venus!",
  "candy2": "You found the ocean pop!",
  "name2": "Earth!",
  "candy3": "You found the strawberry gummy!",
  "name3": "Mars!",
  "candy4": "You found the storm swirl!",
  "name4": "Jupiter!",
  "candy5": "You found the saturn ring!",
  "name5": "Saturn!",
  "candy6": "You found the frosty mint!",
  "name6": "Uranus!",
  "candy7": "You found the blizzard twist!",
  "name7": "Neptune!",
  "key0": "Can you find zero?",
  "key1": "Can you find one?",
  "key2": "Can you find two?",
  "key3": "Can you find three?",
  "key4": "Can you find four?",
  "key5": "Can you find five?",
  "key6": "Can you find six?",
  "key7": "Can you find seven?",
  "key8": "Can you find eight?",
  "key9": "Can you find nine?"
};
for (const w of worlds) w.facts.forEach((fact,n)=>{scripts['planet'+w.id+'-'+n]=w.name+'! '+fact});
