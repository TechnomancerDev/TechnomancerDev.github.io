// Text marked as a draft shows as a placeholder on the page.
window.PROFILE = {
  bio: [
    { text: 'Who you are and what you make, in two or three sentences.', draft: true },
    { text: 'What you are working on now and the kind of work you want next.', draft: true }
  ],
  skills: {
    x: { title: 'Unity', items: ['Languages', 'Render pipelines', 'Platforms shipped'], draft: true },
    y: { title: 'Creative tech', items: ['Hardware and sensors', 'XR or realtime tools', 'Web and other code'], draft: true },
    z: { title: 'Digital art', items: ['2D tools', '3D tools', 'Media and techniques'], draft: true }
  },
  links: [
    { label: 'GitHub', value: 'TechnomancerDev', href: 'https://github.com/TechnomancerDev' },
    { label: 'Email', value: 'Address to publish', href: '', draft: true },
    { label: 'Art portfolio', value: 'ArtStation, Behance or similar', href: '', draft: true },
    { label: 'Games', value: 'itch.io, Steam or similar', href: '', draft: true },
    { label: 'LinkedIn', value: 'Profile', href: '', draft: true }
  ]
};
