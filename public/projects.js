/* =====================================================================
   THIS IS THE FILE YOU EDIT.
   Everything on the site that is about you lives here.
   Save, refresh the page, done.
   ===================================================================== */

const SITE = {
  name: "Samuel Ignell",
  intro: "My coding projects, click them to expand and see more.",

  // Shown below the projects: scroll down to see it.
  about: [
    "Hello, I'm Samuel Ignell and I love creating things and watching them come together, From coding to video to 3D work or robotics/mechanical work, I enjoy the process as much as the outcome.",
    "I love to learn by doing and experimenting with new technologies and techniques."
  ],

  // Short facts shown beside the about text. Add or remove lines freely.
  facts: [
    ["Current ongoing project", "A hitman like game where you play as a drone, developing using unreal engine, blender and adobe substance painter"],
    ["Favourite languages", "JavaScript, Python, PHP, PostgreSQL, C++"],
    ["Favourite tools", "Visual Studio Code, Adobe after effects, GitHub, Unreal Engine, Blender"],
  ],

  email: "samuelignell@hotmail.com",

  links: [
    ["GitHub", "https://github.com/Samign"],
    ["LinkedIn", "https://www.linkedin.com/in/samuelignell/"]
  ],
};

const SETTINGS = {
  startStone: "auto",   // white or dark mode
  slab: 3.7,            // any number: each one gives a different piece of marble
  speed: 1,             // all stone animations
  porttraitColor: 0.8,  // how much colour to include in my portrait
  hoverCrack: 20,       // how wide the crack opens under the pointer, in pixels
  screws: true,         // false fixes the plaque to the wall for good
  gravity: 2400,        // how hard a loose plaque falls
  bounce: 0.28,         // 0 lands dead, 0.6 is very lively
  screwRise: 0.1        // how much a screw grows as it comes out
};

/* ---------------------------------------------------------------------
   PROJECTS
   Copy a block, change the text, and a new title is cut into the marble.

   id      short name for the link, letters, digits and hyphens only
   title   set into the marble
   line    one sentence, shown first when the marble opens
   about   longer text, shown under it
   kind    a word for what sort of project it is
   year    any text
   tools   list of what you used
   hint    how to play with it (optional)
   live    link to the running project (optional)
   code    link to the source (optional)

   For the picture, use ONE of these:
   image   "images/my-project.png"  a screenshot, placed in the images folder
   demo    a live demo from demos.js: flock, maze, life, pendulum, cloth, steps
   Leave both out and the project opens with text only.
   --------------------------------------------------------------------- */

const PROJECTS = [
    {
    id: "fooddecider",
    title: "Food Decider",
    line: "Helping you decide what to eat",
    about: "A website to help you decide what to eat based on your preferences and the ingredients you have available, The app calculates the protein, fat and carbohydrate content of each recipe, The webapp has an local AI LLM model that is used to import recipes from a link and to make sure the right ingredients is matched to the right nutrient information in the database.",
    kind: "Website",
    year: "2026",
    tools: ["JavaScript", "php", "PostgreSQL", "HTML", "CSS", "Python", "LLM Llama model", "Docker", "git"],
    code: "https://github.com/Samign/fooddecider",
    link: "https://fooddecider.com"
  },
  {
    id: "Decoplanner",
    title: "Deco planner",
    line: "decompression planning for the company UNIQUE DIVE & Travel karlskrona",
    about: "A decompression planning webapp for scuba diving, The app calculates the decompression stops needed for a dive based on the depth and time of the dive, The app utilises the DecoTengu library to calculate the decompression stops paired with a nice intuitive interface and design.",
    kind: "Web Application",
    year: "2025",
    tools: ["Python", "flask", "javascript", "HTML", "CSS", "git"]
  },
  {
    id: "kampanjmiddag",
    title: "Kampanjmiddag",
    line: "Recipes with ingredients on sale",
    about: "A website to show recipes that currently have ingredients on sale in a select group of swedish grocery stores, The app calculates the protein, fat and carbohydrate content of each recipe, The webapp has an local AI LLM model that reads the recipe pages and to make sure the right ingredients is matched to the right nutrient information in the database.",
    kind: "Website",
    year: "2025",
    tools: ["JavaScript", "php", "PostgreSQL", "HTML", "CSS", "Python", "LLM Llama model", "Docker", "git"],
    code: "https://github.com/Samign/Kampanjmiddag",
    link: "https://kampanjmiddag.com"
  },
  {
    id: "hattholmen",
    title: "Hattholmen 3D architecture visualization",
    line: "3D architecture visualization",
    about: "A 3D architecture visualization project for Hattholmen in collaboration and for karlskrona municipality, showcasing the design and layout of the new concept area and buildings.",
    kind: "3D Visualization",
    year: "2021",
    tools: ["Blender", "Adobe Photoshop"],
  },
    {
    id: "E-Library system for educators",
    title: "E-Library system for educators",
    line: "Digital library system for educational institutions",
    about: "A digital library system designed for educators to access and manage the bookings of educational books, This collaboration project for Karlskorna municipality was given to me and a classmate by our teacher after we completed the whole course of programming and web development way ahead of schedule",
    kind: "Web Application",
    year: "2021",
    tools: ["php", "MySQL", "HTML", "CSS", "JavaScript"]
  }

];
