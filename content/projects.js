// One entry per project, in display order. The first entry is the featured one.
//
// axes   how much of each discipline the project used, 0 to 1
//        x = Unity, y = creative technology, z = digital art
// cover  path to an image or video, e.g. 'assets/work/my-game/cover.webp'
//        .mp4 and .webm covers play muted on a loop
// draft  set to true while the entry is a placeholder
window.PROJECTS = [
  {
    title: 'Featured Unity project',
    summary: 'What it is, who it was for, and the part you built. Two or three sentences.',
    role: 'Your role',
    year: 'Year',
    platform: 'Platform',
    tools: ['Unity version', 'Main tools'],
    axes: { x: 1, y: 0.5, z: 0.3 },
    cover: '',
    coverAlt: '',
    links: [],
    draft: true
  },
  {
    title: 'Installation or interactive prototype',
    summary: 'What people do with it and how it responds.',
    role: 'Your role',
    year: 'Year',
    platform: 'Hardware or venue',
    tools: ['Sensors', 'Software'],
    axes: { x: 0.4, y: 1, z: 0.4 },
    cover: '',
    coverAlt: '',
    links: [],
    draft: true
  },
  {
    title: 'Game jam or short game',
    summary: 'The theme, the time limit and what shipped.',
    role: 'Your role',
    year: 'Year',
    platform: 'Platform',
    tools: ['Unity version'],
    axes: { x: 0.9, y: 0.2, z: 0.6 },
    cover: '',
    coverAlt: '',
    links: [],
    draft: true
  },
  {
    title: 'Shader, VFX or editor tool',
    summary: 'The problem it solves and who uses it.',
    role: 'Your role',
    year: 'Year',
    platform: 'Render pipeline',
    tools: ['Shader Graph, HLSL, C#'],
    axes: { x: 0.8, y: 0.6, z: 0.5 },
    cover: '',
    coverAlt: '',
    links: [],
    draft: true
  },
  {
    title: 'Art-led project',
    summary: 'The piece, the medium and how it was made.',
    role: 'Your role',
    year: 'Year',
    platform: 'Medium',
    tools: ['Main tools'],
    axes: { x: 0.2, y: 0.4, z: 1 },
    cover: '',
    coverAlt: '',
    links: [],
    draft: true
  }
];
