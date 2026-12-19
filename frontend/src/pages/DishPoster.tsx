import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

const dishes = [
  { image: "/toast.png", label: "тосты", alt: "Тосты с помидорами, сыром и базиликом", products: "Хлеб, помидоры, сыр, базилик" },
  { image: "/soup.jpg", label: "суп", alt: "Тыквенный суп со сливками и семечками", products: "Тыква, сливки, лук, тыквенные семечки, тимьян" },
  { image: "/steak.jpg", label: "стейк", alt: "Стейк с картофелем и розмарином", products: "Говядина, картофель, розмарин, чеснок, масло" },
];

export default function DishPoster({ fill }: { fill: (products: string) => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % dishes.length), 20000);
    return () => window.clearTimeout(timer);
  }, [paused, index]);

  const dish = dishes[index];
  return (
    <div className="poster-frame">
      <button className="poster" type="button" aria-label={dish.alt + ". Подставить продукты"}
        onClick={() => fill(dish.products)}>
        {dishes.map((item, i) => (
          <img key={item.image} src={item.image} alt={item.alt}
            aria-hidden={i !== index} className={i === index ? "visible-dish" : ""} />
        ))}
        <span>Хочу<br />{dish.label}!</span>
      </button>
      <div className="poster-controls">
        {dishes.map((item, i) => (
          <button type="button" key={item.image} aria-label={"Показать: " + item.alt}
            aria-pressed={i === index} onClick={() => setIndex(i)} />
        ))}
        <button type="button" aria-label={paused ? "Возобновить показ" : "Приостановить показ"}
          onClick={() => setPaused(!paused)}>
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </div>
  );
}
