import { useEffect } from "react";
import type { RefObject } from "react";

export default function useHaloAnimation(
  canvasRef: RefObject<HTMLCanvasElement | null>
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!canvas) return;

    const gl = canvas!.getContext("webgl");
    if (!gl) return;

    if (!gl) return;

    const vertexShaderSource = `
      attribute vec2 a_position;
      varying vec2 v_texCoord;

      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fragmentShaderSource = `
      precision highp float;

      varying vec2 v_texCoord;

      uniform float u_time;
      uniform vec2 u_resolution;

      float noise(vec2 p){
        return fract(
          sin(dot(p, vec2(12.9898,78.233)))
          * 43758.5453
        );
      }

      void main(){

        vec2 uv = v_texCoord;

        float color1 =
          sin(uv.x * 5.0 + u_time * 0.5) * 0.5 + 0.5;

        float color2 =
          sin(uv.y * 3.0 - u_time * 0.3) * 0.5 + 0.5;

        vec3 royalBlue =
          vec3(0.043,0.302,0.569);

        vec3 midnight =
          vec3(0.02,0.10,0.20);

        vec3 lightBlue =
          vec3(0.10,0.40,0.70);

        vec3 finalColor =
          mix(royalBlue, midnight, color1);

        finalColor =
          mix(finalColor, lightBlue, color2 * 0.3);

        float grain =
          noise(uv * u_resolution.xy + u_time) * 0.03;

        finalColor += grain;

        gl_FragColor = vec4(finalColor,1.0);

      }
    `;

    function createShader(
      type: number,
      source: string
    ): WebGLShader | null {
      const shader = gl!.createShader(type);

      if (!shader) return null;

      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);

      if (
        !gl!.getShaderParameter(
          shader,
          gl!.COMPILE_STATUS
        )
      ) {
        console.error(
          gl!.getShaderInfoLog(shader)
        );

        gl!.deleteShader(shader);

        return null;
      }

      return shader;
    }

    const vertexShader = createShader(
      gl!.VERTEX_SHADER,
      vertexShaderSource
    );

    const fragmentShader = createShader(
      gl!.FRAGMENT_SHADER,
      fragmentShaderSource
    );

    if (!vertexShader || !fragmentShader) return;

    const program = gl!.createProgram();

    if (!program) return;

    gl!.attachShader(program, vertexShader);
    gl!.attachShader(program, fragmentShader);

    gl!.linkProgram(program);

    if (
      !gl!.getProgramParameter(
        program,
        gl!.LINK_STATUS
      )
    ) {
      console.error(
        gl!.getProgramInfoLog(program)
      );
      return;
    }

    const buffer = gl!.createBuffer();

    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);

    gl!.bufferData(
      gl!.ARRAY_BUFFER,
      new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
         1,  1,
      ]),
      gl!.STATIC_DRAW
    );

    const positionLocation =
      gl!.getAttribLocation(
        program,
        "a_position"
      );

    const timeLocation =
      gl!.getUniformLocation(
        program,
        "u_time"
      );

    const resolutionLocation =
      gl!.getUniformLocation(
        program,
        "u_resolution"
      );

    function resizeCanvas() {

      const dpr =
        window.devicePixelRatio || 1;

      const size = 320;

      canvas!.width = size * dpr;
      canvas!.height = size * dpr;

      canvas!.style.width = "160px";
      canvas!.style.height = "160px";

      gl!.viewport(
        0,
        0,
        canvas!.width,
        canvas!.height
      );
    }

    resizeCanvas();

    let animationId = 0;

    function render(time: number) {

      gl!.clear(gl!.COLOR_BUFFER_BIT);

      gl!.useProgram(program);

      gl!.enableVertexAttribArray(
        positionLocation
      );

      gl!.vertexAttribPointer(
        positionLocation,
        2,
        gl!.FLOAT,
        false,
        0,
        0
      );

      gl!.uniform1f(
        timeLocation,
        time * 0.001
      );

      gl!.uniform2f(
        resolutionLocation,
        canvas!.width,
        canvas!.height
      );

      gl!.drawArrays(
        gl!.TRIANGLE_STRIP,
        0,
        4
      );

      animationId =
        requestAnimationFrame(render);
    }

    animationId =
      requestAnimationFrame(render);

    window.addEventListener(
      "resize",
      resizeCanvas
    );

    return () => {

      cancelAnimationFrame(animationId);

      window.removeEventListener(
        "resize",
        resizeCanvas
      );

      gl!.deleteProgram(program);
      gl!.deleteShader(vertexShader);
      gl!.deleteShader(fragmentShader);

    };

  }, [canvasRef]);
}
