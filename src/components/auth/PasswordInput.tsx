import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

const PasswordInput = (props: InputHTMLAttributes<HTMLInputElement>) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className="field pr-11" />
      <button
        type="button"
        data-testid={props.id ? `${props.id}-toggle` : undefined}
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink/50 hover:text-ink"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
};

export default PasswordInput;
