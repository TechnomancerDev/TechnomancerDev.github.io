---
title: Layered Fresnel Starfield
medium: Unity Shader
tools: Unity, Shader Graph, URP
---
A Shader Graph material for Unity's Universal Render Pipeline that covers an object with a glowing rim, a field of moving stars and up to three scrolling texture layers. The package comes with four example materials on four spheres.

Shown here are those four materials rendered in Unity, with nebula and star panoramas from SineVFX's Galaxy Materials in the texture layers and as the background.

## How it works

The rim is a Fresnel effect whose power follows a noise, so its edge breaks up instead of staying smooth, and the same noise blends it between two colours. Inside the rim, the base colour and the stars show through.

The stars come from a sub-graph. It projects the direction from the camera onto a plane, so the stars stay with the view as the object turns, and keeps only the highest peaks of a noise. Each star takes a colour from a gradient, picked at random, and the field drifts over time.

Three texture layers can sit on top, each with its own tiling, scroll speed, saturation and opacity.
