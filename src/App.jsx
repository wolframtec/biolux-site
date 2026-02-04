import React, {
  Suspense,
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Points, PointMaterial, useProgress } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Matrix4, Object3D, Vector3 } from "three";

gsap.registerPlugin(ScrollTrigger);

const PRODUCTS = [
  {
    id: "neural-optimizer",
    name: "Neural Optimizer",
    price: 149,
    description: "Cognitive enhancement formula",
  },
  {
    id: "cellular-restore",
    name: "Cellular Restore",
    price: 199,
    description: "Mitochondrial support complex",
  },
  {
    id: "gene-shield",
    name: "Gene Shield",
    price: 249,
    description: "DNA protection supplement",
  },
  {
    id: "synapse-boost",
    name: "Synapse Boost",
    price: 179,
    description: "Neurotransmitter optimization",
  },
  {
    id: "longevity-core",
    name: "Longevity Core",
    price: 299,
    description: "Telomere maintenance blend",
  },
];

const CartContext = createContext(null);

function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  const addItem = useCallback((product) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  }, []);

  const removeItem = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateQty = useCallback((id, qty) => {
    setItems((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.qty * item.price,
    0
  );

  const value = {
    items,
    addItem,
    removeItem,
    updateQty,
    clear,
    itemCount,
    subtotal,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

function usePingSound() {
  const ctxRef = useRef(null);
  return useCallback(() => {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.0001;

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    osc.start(now);
    osc.stop(now + 0.25);
  }, []);
}

function useLenisScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      smoothTouch: false,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const raf = (time) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);
}

function generateDNA(nodeCount) {
  const radius = 1.05;
  const height = 16;
  const turns = 9;
  const segments = 260;
  const rungStep = 6;

  const strandA = [];
  const strandB = [];
  const rungs = [];
  const nodes = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = t * Math.PI * 2 * turns;
    const y = (t - 0.5) * height;
    const ax = Math.cos(angle) * radius;
    const az = Math.sin(angle) * radius;
    const bx = Math.cos(angle + Math.PI) * radius;
    const bz = Math.sin(angle + Math.PI) * radius;

    strandA.push([ax, y, az]);
    strandB.push([bx, y, bz]);

    if (i % rungStep === 0) {
      rungs.push({ from: [ax, y, az], to: [bx, y, bz] });
    }
  }

  for (let i = 0; i < nodeCount; i += 1) {
    const t = (i + 1) / (nodeCount + 1);
    const angle = t * Math.PI * 2 * turns;
    const y = (t - 0.5) * height;
    const offset = radius * 1.9;
    const x = Math.cos(angle) * offset;
    const z = Math.sin(angle) * offset;

    nodes.push({ t, position: [x, y, z] });
  }

  return { radius, height, turns, strandA, strandB, rungs, nodes };
}

function InstancedStrand({ positions, color, emissive }) {
  const meshRef = useRef(null);

  useEffect(() => {
    if (!meshRef.current) return;
    const temp = new Matrix4();

    positions.forEach((pos, i) => {
      temp.setPosition(pos[0], pos[1], pos[2]);
      meshRef.current.setMatrixAt(i, temp);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh ref={meshRef} args={[null, null, positions.length]}>
      <sphereGeometry args={[0.085, 16, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={emissive}
        emissiveIntensity={1.35}
        roughness={0.25}
        metalness={0.4}
      />
    </instancedMesh>
  );
}

function InstancedRungs({ pairs }) {
  const meshRef = useRef(null);

  useEffect(() => {
    if (!meshRef.current) return;
    const up = new Vector3(0, 1, 0);
    const temp = new Object3D();

    pairs.forEach((pair, i) => {
      const from = new Vector3(...pair.from);
      const to = new Vector3(...pair.to);
      const dir = to.clone().sub(from);
      const mid = from.clone().add(to).multiplyScalar(0.5);

      temp.position.copy(mid);
      temp.scale.set(1, dir.length(), 1);
      temp.quaternion.setFromUnitVectors(up, dir.clone().normalize());
      temp.updateMatrix();

      meshRef.current.setMatrixAt(i, temp.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [pairs]);

  return (
    <instancedMesh ref={meshRef} args={[null, null, pairs.length]}>
      <cylinderGeometry args={[0.02, 0.02, 1, 8]} />
      <meshStandardMaterial
        color="#9b5de5"
        emissive="#6a2fe0"
        emissiveIntensity={0.9}
        roughness={0.35}
        metalness={0.2}
      />
    </instancedMesh>
  );
}

function DNAHelix({ data, products, setCardRef, onAdd }) {
  const groupRef = useRef(null);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.12;
  });

  return (
    <group ref={groupRef}>
      <InstancedStrand
        positions={data.strandA}
        color="#00f5d4"
        emissive="#00f5d4"
      />
      <InstancedStrand
        positions={data.strandB}
        color="#9b5de5"
        emissive="#9b5de5"
      />
      <InstancedRungs pairs={data.rungs} />
      {data.nodes.map((node, index) => (
        <Html
          key={products[index].id}
          position={node.position}
          transform
          distanceFactor={2.6}
          zIndexRange={[40, 0]}
        >
          <ProductCard
            ref={(el) => setCardRef(el, index)}
            product={products[index]}
            onAdd={onAdd}
          />
        </Html>
      ))}
    </group>
  );
}

function CameraRig({ progressRef, height, radius }) {
  const { camera } = useThree();
  const tempPos = useMemo(() => new Vector3(), []);
  const lookAt = useMemo(() => new Vector3(), []);

  useFrame(() => {
    const t = progressRef.current.t;
    const y = (t - 0.5) * height;
    const angle = t * Math.PI * 2 * 2.4;
    const orbit = radius * 3.2;
    const x = Math.cos(angle) * orbit;
    const z = Math.sin(angle) * orbit;

    tempPos.set(x, y, z);
    camera.position.lerp(tempPos, 0.12);
    lookAt.set(0, y, 0);
    camera.lookAt(lookAt);
  });

  return null;
}

function ParticlesField() {
  const [count, setCount] = useState(700);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.innerWidth < 768) setCount(320);
  }, []);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const radius = 18 + Math.random() * 12;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 24;
      arr[i * 3] = Math.cos(theta) * radius;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(theta) * radius;
    }
    return arr;
  }, [count]);

  return (
    <Points positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial
        color="#00f5d4"
        size={0.04}
        sizeAttenuation
        depthWrite={false}
        transparent
        opacity={0.45}
      />
    </Points>
  );
}

function Scene({ data, products, setCardRef, onAdd, progressRef }) {
  return (
    <>
      <color attach="background" args={["#0a0a0f"]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[6, 8, 6]} intensity={1.1} />
      <ParticlesField />
      <DNAHelix
        data={data}
        products={products}
        setCardRef={setCardRef}
        onAdd={onAdd}
      />
      <CameraRig
        progressRef={progressRef}
        height={data.height}
        radius={data.radius}
      />
      <EffectComposer>
        <Bloom intensity={0.9} luminanceThreshold={0.2} />
      </EffectComposer>
    </>
  );
}

const ProductCard = forwardRef(function ProductCard(
  { product, onAdd },
  ref
) {
  const innerRef = useRef(null);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;

    const handleMove = (event) => {
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const rotateX = ((y / rect.height) * 2 - 1) * -6;
      const rotateY = ((x / rect.width) * 2 - 1) * 6;
      el.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    };

    const reset = () => {
      el.style.transform = "rotateX(0deg) rotateY(0deg)";
    };

    el.addEventListener("mousemove", handleMove);
    el.addEventListener("mouseleave", reset);

    return () => {
      el.removeEventListener("mousemove", handleMove);
      el.removeEventListener("mouseleave", reset);
    };
  }, []);

  return (
    <div ref={ref} className="product-card glass">
      <div ref={innerRef} className="card-inner">
        <div className="card-image" />
        <div className="card-content">
          <h3 className="card-title">{product.name}</h3>
          <p className="card-text">{product.description}</p>
          <div className="card-footer">
            <span className="card-price mono">${product.price}</span>
            <button
              type="button"
              className="card-button"
              data-cursor="hover"
              onClick={() => onAdd(product)}
            >
              Add to Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

function LoadingScreen() {
  const { active, progress } = useProgress();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timeout = setTimeout(() => setVisible(false), 1200);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!active && progress >= 100) {
      const timeout = setTimeout(() => setVisible(false), 300);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [active, progress]);

  if (!visible) return null;

  return (
    <div className="loading-screen">
      <div className="loading-dna">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="loading-text mono">Sequencing {progress.toFixed(0)}%</div>
    </div>
  );
}

function CustomCursor() {
  const cursorRef = useRef(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return undefined;

    const move = (event) => {
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };

    const handleOver = (event) => {
      if (event.target.closest("[data-cursor='hover']")) {
        cursor.classList.add("is-hover");
      }
    };

    const handleOut = (event) => {
      if (event.target.closest("[data-cursor='hover']")) {
        cursor.classList.remove("is-hover");
      }
    };

    window.addEventListener("mousemove", move);
    document.addEventListener("mouseover", handleOver);
    document.addEventListener("mouseout", handleOut);

    return () => {
      window.removeEventListener("mousemove", move);
      document.removeEventListener("mouseover", handleOver);
      document.removeEventListener("mouseout", handleOut);
    };
  }, []);

  return <div ref={cursorRef} className="custom-cursor" />;
}

function CartButton({ onClick }) {
  const { itemCount } = useCart();
  return (
    <button
      type="button"
      className="cart-button"
      onClick={onClick}
      data-cursor="hover"
    >
      <span>Cart</span>
      <span className="cart-count mono">{itemCount}</span>
    </button>
  );
}

function CartPanel({ open, onClose, checkout, onCheckout }) {
  const { items, subtotal, updateQty, removeItem, clear } = useCart();

  return (
    <div className={`cart-panel glass ${open ? "open" : ""}`}>
      <div className="cart-header">
        <h2>Cart</h2>
        <button type="button" onClick={onClose} data-cursor="hover">
          Close
        </button>
      </div>

      {!checkout && (
        <div className="cart-items">
          {items.length === 0 && (
            <p className="cart-empty">Your cart is empty.</p>
          )}
          {items.map((item) => (
            <div key={item.id} className="cart-item">
              <div>
                <div className="cart-item-title">{item.name}</div>
                <div className="mono">${item.price}</div>
              </div>
              <div className="cart-qty">
                <button
                  type="button"
                  onClick={() => updateQty(item.id, item.qty - 1)}
                >
                  -
                </button>
                <span className="mono">{item.qty}</span>
                <button
                  type="button"
                  onClick={() => updateQty(item.id, item.qty + 1)}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="cart-remove"
                onClick={() => removeItem(item.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {checkout && (
        <div className="checkout">
          <div className="checkout-summary">
            <h3>Order Summary</h3>
            {items.map((item) => (
              <div key={item.id} className="checkout-line mono">
                <span>
                  {item.name} x{item.qty}
                </span>
                <span>${item.price * item.qty}</span>
              </div>
            ))}
            <div className="checkout-total mono">Subtotal: ${subtotal}</div>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              clear();
              onCheckout(false);
              onClose();
            }}
            className="checkout-form"
          >
            <label>
              Name
              <input type="text" required />
            </label>
            <label>
              Email
              <input type="email" required />
            </label>
            <button type="submit" className="primary-button" data-cursor="hover">
              Place Order
            </button>
          </form>
        </div>
      )}

      <div className="cart-footer">
        <div className="mono">Subtotal: ${subtotal}</div>
        {!checkout && (
          <button
            type="button"
            className="primary-button"
            onClick={() => onCheckout(true)}
            data-cursor="hover"
          >
            Proceed to Checkout
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const rootRef = useRef(null);
  const scrollRef = useRef(null);
  const triggerRefs = useRef([]);
  const cardRefs = useRef([]);
  const progressRef = useRef({ t: 0 });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);

  const ping = usePingSound();
  const dnaData = useMemo(() => generateDNA(PRODUCTS.length), []);

  useLenisScroll();

  useEffect(() => {
    if (!scrollRef.current) return undefined;

    const stops = dnaData.nodes.map((node) => node.t);
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: scrollRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      },
    });

    const allStops = [0, ...stops, 1];
    allStops.forEach((stop, index) => {
      timeline.to(progressRef.current, {
        t: stop,
        duration: 1,
        ease: "power1.inOut",
      });
      if (index < allStops.length - 1) {
        timeline.to(progressRef.current, {
          t: stop,
          duration: 0.35,
        });
      }
    });

    return () => {
      timeline.scrollTrigger?.kill();
      timeline.kill();
    };
  }, [dnaData.nodes]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      triggerRefs.current.forEach((section, index) => {
        const card = cardRefs.current[index];
        if (!section || !card) return;

        const image = card.querySelector(".card-image");
        const title = card.querySelector(".card-title");
        const text = card.querySelector(".card-text");
        const button = card.querySelector(".card-button");

        gsap.set(card, { autoAlpha: 0, x: 80 });
        gsap.set([image, title, text, button], { autoAlpha: 0, x: 20 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top center",
            end: "bottom center",
            scrub: 1,
          },
        });

        tl.to(card, { autoAlpha: 1, x: 0, duration: 0.5 })
          .to(image, { autoAlpha: 1, x: 0, duration: 0.3 }, 0.1)
          .to(title, { autoAlpha: 1, x: 0, duration: 0.3 }, 0.18)
          .to(text, { autoAlpha: 1, x: 0, duration: 0.3 }, 0.26)
          .to(button, { autoAlpha: 1, x: 0, duration: 0.3 }, 0.36)
          .to(card, { autoAlpha: 0, x: -60, duration: 0.6 }, 0.85);
      });
    }, rootRef);

    ScrollTrigger.refresh();

    return () => ctx.revert();
  }, []);

  const handleAdd = (product, addItem) => {
    ping();
    addItem(product);
  };

  return (
    <CartProvider>
      <CartContent
        rootRef={rootRef}
        scrollRef={scrollRef}
        triggerRefs={triggerRefs}
        cardRefs={cardRefs}
        progressRef={progressRef}
        dnaData={dnaData}
        cartOpen={cartOpen}
        setCartOpen={setCartOpen}
        checkout={checkout}
        setCheckout={setCheckout}
        handleAdd={handleAdd}
      />
    </CartProvider>
  );
}

function CartContent({
  rootRef,
  scrollRef,
  triggerRefs,
  cardRefs,
  progressRef,
  dnaData,
  cartOpen,
  setCartOpen,
  checkout,
  setCheckout,
  handleAdd,
}) {
  const cart = useCart();

  return (
    <div
      ref={rootRef}
      className="page relative min-h-screen text-white"
    >
      <CustomCursor />
      <div className="background" />
      <div className="parallax parallax-1" />
      <div className="parallax parallax-2" />

      <CartButton onClick={() => setCartOpen(true)} />
      <CartPanel
        open={cartOpen}
        onClose={() => {
          setCartOpen(false);
          setCheckout(false);
        }}
        checkout={checkout}
        onCheckout={setCheckout}
      />

      <div ref={scrollRef} className="scroll-space">
        <div className="canvas-wrap">
          <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6], fov: 40 }}>
            <Suspense fallback={null}>
              <Scene
                data={dnaData}
                products={PRODUCTS}
                setCardRef={(el, index) => {
                  cardRefs.current[index] = el;
                }}
                onAdd={(product) => handleAdd(product, cart.addItem)}
                progressRef={progressRef}
              />
            </Suspense>
          </Canvas>
        </div>

        <div className="hero flex items-center">
          <div className="hero-content max-w-xl">
            <div className="eyebrow mono">Bio-Lux Systems</div>
            <h1>Genome-Grade Wellness</h1>
            <p>
              Traverse a living helix. Discover biotech formulations engineered
              for peak cognition, cellular recovery, and longevity.
            </p>
          </div>
        </div>

        <div className="scroll-triggers">
          {PRODUCTS.map((product, index) => (
            <section
              key={product.id}
              ref={(el) => {
                triggerRefs.current[index] = el;
              }}
              className="trigger-section"
            />
          ))}
        </div>
      </div>

      <LoadingScreen />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&family=IBM+Plex+Mono:wght@400;600&display=swap');

        :root {
          --bg: #0a0a0f;
          --cyan: #00f5d4;
          --violet: #9b5de5;
          --warm: #f5f2ea;
        }

        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: var(--bg);
          color: var(--warm);
          font-family: 'Space Grotesk', sans-serif;
          overflow-x: hidden;
        }

        #root {
          min-height: 100vh;
        }

        .page {
          position: relative;
          min-height: 100vh;
          background: var(--bg);
          color: var(--warm);
        }

        .mono {
          font-family: 'IBM Plex Mono', monospace;
          letter-spacing: 0.02em;
        }

        .background {
          position: fixed;
          inset: 0;
          background: radial-gradient(circle at 20% 20%, rgba(0, 245, 212, 0.12), transparent 40%),
            radial-gradient(circle at 80% 30%, rgba(155, 93, 229, 0.12), transparent 45%),
            linear-gradient(180deg, rgba(10, 10, 15, 0.9), rgba(4, 4, 9, 0.98));
          z-index: 0;
        }

        .parallax {
          position: fixed;
          inset: -20% 0 auto 0;
          height: 60vh;
          background: radial-gradient(circle at 50% 50%, rgba(0, 245, 212, 0.08), transparent 60%);
          filter: blur(10px);
          z-index: 0;
          animation: drift 18s ease-in-out infinite;
        }

        .parallax-2 {
          inset: auto 0 -20% 0;
          height: 50vh;
          background: radial-gradient(circle at 50% 50%, rgba(155, 93, 229, 0.12), transparent 60%);
          animation-delay: 6s;
        }

        @keyframes drift {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(30px);
          }
        }

        .canvas-wrap {
          position: fixed;
          inset: 0;
          z-index: 1;
        }

        .scroll-space {
          position: relative;
          height: 500vh;
          z-index: 2;
        }

        .hero {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 100vh;
          display: flex;
          align-items: center;
          padding: 0 8vw;
          z-index: 2;
          pointer-events: none;
        }

        .hero-content {
          max-width: 520px;
          backdrop-filter: blur(8px);
        }

        .hero h1 {
          font-size: clamp(2.6rem, 5vw, 4.2rem);
          margin: 0 0 1rem;
          letter-spacing: 0.02em;
        }

        .hero p {
          font-size: 1.1rem;
          line-height: 1.6;
          color: rgba(245, 242, 234, 0.8);
        }

        .eyebrow {
          text-transform: uppercase;
          font-size: 0.85rem;
          color: var(--cyan);
          letter-spacing: 0.22em;
          margin-bottom: 1rem;
        }

        .scroll-triggers {
          position: relative;
          height: 500vh;
        }

        .trigger-section {
          height: 100vh;
        }

        .glass {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: 0 0 30px rgba(0, 245, 212, 0.08);
          backdrop-filter: blur(12px);
        }

        .product-card {
          width: 320px;
          border-radius: 18px;
          padding: 18px;
          pointer-events: auto;
        }

        .card-inner {
          transform-style: preserve-3d;
          transition: transform 0.2s ease;
        }

        .card-image {
          height: 150px;
          border-radius: 12px;
          background: linear-gradient(135deg, rgba(0, 245, 212, 0.2), rgba(155, 93, 229, 0.4));
          border: 1px solid rgba(255, 255, 255, 0.12);
          margin-bottom: 16px;
        }

        .card-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .card-title {
          margin: 0;
          font-size: 1.2rem;
        }

        .card-text {
          margin: 0;
          color: rgba(245, 242, 234, 0.7);
        }

        .card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .card-price {
          font-size: 1.1rem;
          color: var(--cyan);
        }

        .card-button {
          border: none;
          background: rgba(0, 245, 212, 0.14);
          color: var(--warm);
          padding: 8px 14px;
          border-radius: 999px;
          cursor: pointer;
          transition: box-shadow 0.2s ease, border 0.2s ease, transform 0.2s ease;
          border: 1px solid rgba(0, 245, 212, 0.4);
        }

        .card-button:hover {
          box-shadow: 0 0 18px rgba(0, 245, 212, 0.4);
          transform: translateY(-1px);
        }

        .product-card:hover {
          box-shadow: 0 0 45px rgba(0, 245, 212, 0.2);
          border-color: rgba(0, 245, 212, 0.5);
        }

        .custom-cursor {
          position: fixed;
          top: 0;
          left: 0;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 1px solid rgba(0, 245, 212, 0.6);
          transform: translate3d(-100px, -100px, 0);
          pointer-events: none;
          z-index: 40;
          transition: transform 0.08s ease, background 0.2s ease, border 0.2s ease;
          mix-blend-mode: screen;
        }

        .custom-cursor.is-hover {
          background: rgba(0, 245, 212, 0.25);
          transform: translate3d(-100px, -100px, 0) scale(1.8);
          border-color: rgba(155, 93, 229, 0.8);
        }

        .cart-button {
          position: fixed;
          top: 24px;
          right: 24px;
          z-index: 30;
          display: flex;
          gap: 10px;
          align-items: center;
          padding: 10px 16px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: rgba(255, 255, 255, 0.08);
          color: var(--warm);
          backdrop-filter: blur(10px);
          cursor: pointer;
        }

        .cart-count {
          padding: 4px 8px;
          border-radius: 999px;
          background: rgba(0, 245, 212, 0.2);
          color: var(--cyan);
          font-size: 0.85rem;
        }

        .cart-panel {
          position: fixed;
          top: 0;
          right: 0;
          width: min(380px, 90vw);
          height: 100vh;
          transform: translateX(110%);
          transition: transform 0.4s ease;
          z-index: 35;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .cart-panel.open {
          transform: translateX(0%);
        }

        .cart-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .cart-header h2 {
          margin: 0;
        }

        .cart-header button {
          background: none;
          border: none;
          color: var(--warm);
          cursor: pointer;
        }

        .cart-items {
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .cart-item {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 12px;
          align-items: center;
          padding: 12px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
        }

        .cart-item-title {
          font-weight: 600;
        }

        .cart-qty {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .cart-qty button {
          width: 26px;
          height: 26px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          background: rgba(255, 255, 255, 0.05);
          color: var(--warm);
          cursor: pointer;
        }

        .cart-remove {
          grid-column: span 2;
          justify-self: start;
          background: none;
          border: none;
          color: rgba(255, 255, 255, 0.6);
          cursor: pointer;
          font-size: 0.85rem;
        }

        .cart-footer {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .primary-button {
          border: none;
          background: rgba(0, 245, 212, 0.16);
          border: 1px solid rgba(0, 245, 212, 0.5);
          color: var(--warm);
          padding: 10px 16px;
          border-radius: 999px;
          cursor: pointer;
        }

        .cart-empty {
          color: rgba(255, 255, 255, 0.6);
        }

        .checkout {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .checkout-summary {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .checkout-line {
          display: flex;
          justify-content: space-between;
          font-size: 0.9rem;
        }

        .checkout-total {
          margin-top: 8px;
          font-size: 1rem;
        }

        .checkout-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .checkout-form label {
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size: 0.9rem;
          color: rgba(255, 255, 255, 0.7);
        }

        .checkout-form input {
          padding: 8px 12px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          background: rgba(255, 255, 255, 0.06);
          color: var(--warm);
        }

        .loading-screen {
          position: fixed;
          inset: 0;
          background: rgba(10, 10, 15, 0.9);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          z-index: 50;
        }

        .loading-dna {
          display: flex;
          gap: 12px;
        }

        .loading-dna span {
          width: 10px;
          height: 40px;
          border-radius: 10px;
          background: linear-gradient(180deg, var(--cyan), var(--violet));
          animation: pulse 1.2s ease-in-out infinite;
        }

        .loading-dna span:nth-child(2) { animation-delay: 0.1s; }
        .loading-dna span:nth-child(3) { animation-delay: 0.2s; }
        .loading-dna span:nth-child(4) { animation-delay: 0.3s; }
        .loading-dna span:nth-child(5) { animation-delay: 0.4s; }
        .loading-dna span:nth-child(6) { animation-delay: 0.5s; }

        @keyframes pulse {
          0%,
          100% { transform: scaleY(0.5); opacity: 0.5; }
          50% { transform: scaleY(1); opacity: 1; }
        }

        .loading-text {
          color: rgba(255, 255, 255, 0.7);
        }

        @media (max-width: 768px) {
          .hero {
            padding: 0 6vw;
          }

          .product-card {
            width: 260px;
          }
        }
      `}</style>
    </div>
  );
}
