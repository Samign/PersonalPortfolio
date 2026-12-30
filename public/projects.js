const SITE = {
  name: "Samuel Ignell",
  role: "Developer who likes to create stuff", // add what you're looking for
  intro: "Click a project to open the stone and see more.",

  // One string per paragraph
  about: [
    "Hello, I'm Samuel. I love creating things and watching them come together, whether it's code, video, 3D or robotics and mechanical work. I enjoy the process as much as the result.",
    "I learn by doing, and I like experimenting with new technologies and techniques."
  ],

  // Shown under the about text
  facts: [
    [
      "Building now",
      "A Hitman-style game where you play as a drone, made with Unreal Engine, Blender and Adobe Substance Painter"
    ],
    ["Favourite languages", "Python, JavaScript, PHP, C++"],
    ["Favourite tools", "Visual Studio Code, GitHub, Unreal Engine, Blender, Adobe After Effects"]
  ],

  email: "samuelignell@hotmail.com",
  // cv: "cv.pdf", // might add CV later

  links: [
    ["GitHub", "https://github.com/Samign"],
    ["LinkedIn", "https://www.linkedin.com/in/samuelignell/"]
  ]
};

const SETTINGS = {
  startStone: "auto", // "black", "white", or "auto" to follow the visitor's device
  speed: 1, // animations: lower is faster
  portraitColor: 0.8, // 0 is bare stone, 1 is full colour
  hoverCrack: 20, // width of the crack under the pointer, in pixels

  screws: true, // false makes the plaque impossible to unscrew
  screwRise: 0.1, // how much a screw grows on its way out
  gravity: 2400,
  bounce: 0.28 // 0 is no bounce at all
};

/*
  id, title, line and about are required.

  id         used in the address, only letters, digits and hyphens
  line       what it is, in one short sentence. Shown on the front page
  about      what it does and what you did
  why        why you built it
  challenge  what was hard and how you solved it
  learned    what you learned
  image      a screenshot from the images folder
  link       address of the website, adds a "Visit the website" button
  code       address of the source code, adds a "Read the code" button
*/
const PROJECTS = [
  {
    id: "kampanjmiddag",
    title: "Kampanjmiddag",
    line: "Dinner recipes based on this week's grocery offers",
    about:
      "Collects the current offers from ICA, Willys, Coop and City Gross and shows recipes that use them, with how much you save and the nutrition per serving. It updates by itself once a day and has over 1,000 recipes.",
    challenge:
      'Shops write offers in different ways, like "2 för 30 kr" or "köp 3 betala för 2", so I turn each one into a price per item. A local AI model then works out which ingredient each product is. If nutrition data is missing for a main ingredient, the site shows no numbers rather than wrong ones.',
    kind: "Website",
    year: "2025",
    tools: ["Python", "FastAPI", "PostgreSQL", "JavaScript", "HTML", "CSS", "Local LLM", "Docker"],
    image: "images/kampanjmiddag.webp",
    link: "https://kampanjmiddag.com",
    code: "https://github.com/Samign/Kampanjmiddag"
  },
  {
    id: "fooddecider",
    title: "Food Decider",
    line: "Helps you decide what to eat with what you have at home",
    about:
      "Pick what's in your kitchen, how much time you have and what kind of meal you want, and it shows the best matches or decides for you. You can import a recipe by pasting a link, and it calculates protein, fat and carbohydrates.",
    why: "For the days when you don't know what to eat.",
    challenge:
      "Getting the nutrition right. Every ingredient in an imported recipe has to be matched to the right food in the database, so a local AI model reads the recipe and helps with the matching.",
    kind: "Website",
    year: "2026",
    tools: ["PHP", "JavaScript", "Python", "PostgreSQL", "HTML", "CSS", "Local LLM", "Docker"],
    image: "images/fooddecider.webp",
    link: "https://fooddecider.com",
    code: "https://github.com/Samign/Fooddecider"
  },
  {
    id: "deco-planner",
    title: "Deco Planner",
    line: "Decompression planning for scuba divers",
    about:
      "A web app made for Unique Dive & Travel in Karlskrona. It takes the depth and time of a dive and calculates the decompression stops with the DecoTengu library, in an interface that's easy to use.",
    why: "This project was from a course assigment, where we were assigned a real client that needed a web app for planning decompression stops for their scuba diving operations.",
    kind: "Web app",
    year: "2025",
    tools: ["Python", "Flask", "JavaScript", "HTML", "CSS"]
  },
  {
    id: "e-library",
    title: "E-Library",
    line: "A booking system for educational books",
    about:
      "A digital library where educators can find educational books and manage their bookings. I built it together with a classmate for Karlskrona municipality.",
    why: "My classmate and I finished our whole programming and web development course well ahead of schedule, so our teacher gave us this real project.",
    kind: "Web app",
    year: "2021",
    tools: ["PHP", "MySQL", "JavaScript", "HTML", "CSS"]
  },
  {
    id: "hattholmen",
    title: "Hattholmen",
    line: "3D visualisation of a planned area, for Karlskrona municipality",
    about:
      "An architecture visualisation made in collaboration with Karlskrona municipality. It shows the design and layout of the new concept area and its buildings.",
    learned: "Learned to work together with a client to bring their vision to life.",
    kind: "3D visualisation",
    year: "2021",
    tools: ["Blender", "Photoshop"],
  }
];