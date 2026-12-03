// Seules les classes three.js utilisées par scene.js : esbuild élimine le reste (tree-shaking).
import { WebGLRenderer, Scene, Fog, PerspectiveCamera, Raycaster, Vector2, Vector3, CylinderGeometry, SphereGeometry,
  HemisphereLight, SpotLight, PointLight, Mesh, CircleGeometry, MeshStandardMaterial, BoxGeometry, PlaneGeometry,
  InstancedMesh, MeshBasicMaterial, AdditiveBlending, Matrix4, Quaternion, Euler, Color, Group,
  MeshLambertMaterial, CanvasTexture, IcosahedronGeometry } from 'three';
window.THREE = { WebGLRenderer, Scene, Fog, PerspectiveCamera, Raycaster, Vector2, Vector3, CylinderGeometry, SphereGeometry,
  HemisphereLight, SpotLight, PointLight, Mesh, CircleGeometry, MeshStandardMaterial, BoxGeometry, PlaneGeometry,
  InstancedMesh, MeshBasicMaterial, AdditiveBlending, Matrix4, Quaternion, Euler, Color, Group,
  MeshLambertMaterial, CanvasTexture, IcosahedronGeometry };
