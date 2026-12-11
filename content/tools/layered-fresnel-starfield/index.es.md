---
title: Campo de estrellas Fresnel en capas
medium: Shader para Unity
---
Un material de Shader Graph para el Universal Render Pipeline de Unity que cubre un objeto con un borde luminoso, un campo de estrellas en movimiento y hasta tres capas de textura que se desplazan. El paquete incluye cuatro materiales de ejemplo en cuatro esferas.

Aquí se muestran esos cuatro materiales renderizados en Unity, con panoramas de nebulosas y estrellas de Galaxy Materials, de SineVFX, en las capas de textura y como fondo.

## Cómo funciona

El borde es un efecto Fresnel cuya potencia sigue un ruido, de modo que su orilla se rompe en lugar de quedar lisa, y el mismo ruido lo mezcla entre dos colores. Dentro del borde se ven el color base y las estrellas.

Las estrellas vienen de un subgrafo. Proyecta la dirección desde la cámara sobre un plano, para que las estrellas sigan a la vista mientras el objeto gira, y conserva solo los picos más altos de un ruido. Cada estrella toma al azar un color de un degradado, y el campo se desplaza con el tiempo.

Encima pueden ir tres capas de textura, cada una con su propio mosaico, velocidad de desplazamiento, saturación y opacidad.
