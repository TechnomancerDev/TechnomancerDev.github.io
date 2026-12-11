---
title: DNA Rush
year: 2023–2026
medium: Educational Browser Game
studio: Uay Balam Studios
role: Game Director, Designer and Main Programmer
team: Eduardo Riqué Rovelo (Game Designer and Character Artist), Sergio Francisco Lazos Díaz (Sound Designer), Manuel Hernández Núñez (Consultant), Ariel Martínez Torres (2D Artist) and Sergio Adrián Núñez Acevedo (Unity Developer)
tools: Unity 6, C#, HLSL, Legends of Learning SDK
order: 1
game: https://app.legendsoflearning.com/v3/join/78FC7z4xOtG7rv3j1gJFpg
game-crop: 1600 1000 84 105.75 1432 805.5
game-note: Runs in the Legends of Learning player.
link: Legends of Learning | https://www.legendsoflearning.com/learning-objectives/gene-mutations/
list-text: intro
---
DNA Rush turns the structure of DNA into a puzzle. Players spin wheels inspired by cell structures to choose nucleotides, match each one with its pair as in real DNA, and build the strand from the bottom up before a descending barrier catches them.

Uay Balam Studios made it for Legends of Learning, where students in grades 6 to 8 play it in the browser as a ten-minute lesson on genes and mutations.

## How it's made

The game runs in Unity 6 on WebGL, through the Legends of Learning SDK. Each of its ten levels is a data asset that sets the DNA sequence to build, which wheels the player gets, how fast the barrier falls and which power-ups can appear. The game supports Spanish and text-to-speech, and saves the player's progress.

After launch, Sergio Adrián Núñez Acevedo upgraded much of the game. He moved it to Unity 6.3, added touch controls, more languages and a rescue rule so the player always has a pair to make, and wrote HLSL shaders for the menu helix, the banded backdrop, the germs and the liquid that floods the screen on game over. He also added new animations and a CRT-style look for Jim the Gene, the game's guide.
