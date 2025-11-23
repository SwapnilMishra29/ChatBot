import React, { useState, useEffect, useRef } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { motion } from "framer-motion";
import {
  FiSend,
  FiSun,
  FiMoon,
  FiMic,
  FiMicOff,
  FiTrash2,
  FiPlus,
  FiCopy,
} from "react-icons/fi";

/**
 * Minimal Clean Chat UI (Left + Right sidebars)
 * - Safe handling for chats / active index (prevents crashes)
 * - Dark / Light theme with conditional classes
 * - Voice input via Web Speech API
 * - Backend call to POST /chat (expects { reply: "..." } response)
 * - Copy button for bot messages
 */

const DEFAULT_CHAT = { title: "New Chat", messages: [] };

export default function App() {
  const [chats, setChats] = useState(() => {
    try {
      const saved = localStorage.getItem("chatSessions");
      return saved ? JSON.parse(saved) : [DEFAULT_CHAT];
    } catch {
      return [DEFAULT_CHAT];
    }
  });

  const [activeChat, setActiveChat] = useState(0);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState("dark");

  const { transcript, listening } = useSpeechRecognition();
  const messagesEndRef = useRef(null);

  // Persist chats
  useEffect(() => {
    try {
      localStorage.setItem("chatSessions", JSON.stringify(chats));
    } catch {}
  }, [chats]);

  // If voice transcript updates, put it into input
  useEffect(() => {
    if (transcript) setInput(transcript);
  }, [transcript]);

  // keep view scrolled
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chats, loading]);

  // Safe helper to ensure chat exists
  const ensureActiveChatValid = (maybeIndex = activeChat) => {
    if (!chats || chats.length === 0) {
      setChats([DEFAULT_CHAT]);
      setActiveChat(0);
      return 0;
    }
    if (maybeIndex < 0) {
      setActiveChat(0);
      return 0;
    }
    if (maybeIndex >= chats.length) {
      const last = chats.length - 1;
      setActiveChat(last);
      return last;
    }
    return maybeIndex;
  };

  // Create new chat
  const createNewChat = () => {
    setChats((prev) => {
      const updated = [...prev, { title: `Chat ${prev.length + 1}`, messages: [] }];
      return updated;
    });
    // setActive to the new chat (use callback form)
    setTimeout(() => setActiveChat((prev) => (prev === chats.length - 1 ? prev + 1 : chats.length)), 0);
  };

  // Delete chat safely
  const deleteChat = (index) => {
    setChats((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      // if no chats left, add default
      if (updated.length === 0) {
        setActiveChat(0);
        return [DEFAULT_CHAT];
      }
      // adjust active chat safely
      setTimeout(() => {
        setActiveChat((currActive) => {
          if (currActive === index) {
            // choose previous chat or 0
            return Math.max(0, index - 1);
          }
          // if current active is after deleted index, shift left by 1
          if (currActive > index) return currActive - 1;
          return currActive;
        });
      }, 0);
      return updated;
    });
  };

  // Copy text helper
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      // optionally show toast later
    } catch (e) {
      console.error("Copy failed", e);
    }
  };

  // Send message to backend
  const handleSend = async () => {
    if (!input.trim()) return;
    const index = ensureActiveChatValid();
    const userMsg = { role: "user", text: input };

    setChats((prev) => {
      const updated = [...prev];
      if (!updated[index]) updated[index] = { title: `Chat ${index + 1}`, messages: [] };
      updated[index].messages.push(userMsg);
      // optionally set title from first message snippet
      if (!updated[index].title || updated[index].title === DEFAULT_CHAT.title) {
        updated[index].title = input.slice(0, 30) || `Chat ${index + 1}`;
      }
      return updated;
    });

    setInput("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:5000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: userMsg.text }),
      });

      const data = await res.json();
      const reply = data?.reply ?? "⚠ Unexpected response from backend";

      setChats((prev) => {
        const updated = [...prev];
        if (!updated[index]) updated[index] = { title: `Chat ${index + 1}`, messages: [] };
        updated[index].messages.push({ role: "bot", text: reply });
        return updated;
      });
    } catch (err) {
      console.error("Send error:", err);
      setChats((prev) => {
        const updated = [...prev];
        if (!updated[index]) updated[index] = { title: `Chat ${index + 1}`, messages: [] };
        updated[index].messages.push({ role: "bot", text: "⚠ Backend unreachable" });
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  // Voice start/stop toggle
  const toggleVoice = () => {
    if (!listening) SpeechRecognition.startListening({ continuous: true });
    else SpeechRecognition.stopListening();
  };

  // Theme helpers
  const isDark = theme === "dark";
  const pageBg = isDark ? "bg-black text-white" : "bg-white text-black";
  const sidebarBgLeft = isDark ? "bg-[#0f0f0f] border-gray-700" : "bg-gray-100 border-gray-300";
  const sidebarBgRight = isDark ? "bg-[#0f0f0f] border-gray-700" : "bg-gray-100 border-gray-300";
  const centerBg = isDark ? "bg-transparent" : "bg-transparent";

  // current messages array (safe)
  const currentMessages = chats[activeChat]?.messages ?? [];

  return (
    <div className={`min-h-screen flex ${pageBg} transition-colors`}>

      {/* LEFT SIDEBAR */}
      <aside className={`w-64 p-4 border-r ${sidebarBgLeft}`}>
        <button
          onClick={createNewChat}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded-md mb-4"
        >
          <FiPlus /> New chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-2">
          {chats.map((c, i) => (
            <div
              key={i}
              onClick={() => setActiveChat(i)}
              className={`p-3 rounded-md cursor-pointer flex justify-between items-center ${
                activeChat === i ? "bg-blue-600 text-white" : isDark ? "bg-[#1b1b1b] text-white" : "bg-white text-black border"
              }`}
            >
              <div className="truncate pr-2">{c.title || `Chat ${i + 1}`}</div>
              <FiTrash2
                onClick={(e) => {
                  e.stopPropagation();
                  deleteChat(i);
                }}
                className={`ml-2 ${isDark ? "text-gray-300" : "text-gray-600"}`}
              />
            </div>
          ))}
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 flex flex-col p-6">
        <header className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-medium">Chat Assistant</h1>
          <button
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="text-2xl"
            aria-label="toggle theme"
          >
            {isDark ? <FiSun /> : <FiMoon />}
          </button>
        </header>

        <section
          className={`flex-1 overflow-y-auto p-2 space-y-3 ${centerBg}`}
          aria-live="polite"
        >
          {currentMessages.length === 0 && !loading && (
            <div className={`text-center opacity-60 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
              Start the conversation — type a message or use suggestions.
            </div>
          )}

          {currentMessages.map((m, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`max-w-[80%] p-3 rounded-xl ${m.role === "user" ? "ml-auto bg-blue-600 text-white" : isDark ? "bg-[#1a1a1a] text-white" : "bg-gray-100 text-black"}`}
            >
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.role === "bot" && (
                <button
                  onClick={() => copyText(m.text)}
                  className={`mt-2 text-sm ${isDark ? "text-gray-300" : "text-gray-600"}`}
                  aria-label="copy response"
                >
                  <FiCopy />
                </button>
              )}
            </motion.div>
          ))}

          {loading && (
            <div className={`opacity-70 ${isDark ? "text-gray-300" : "text-gray-700"}`}>Typing…</div>
          )}

          <div ref={messagesEndRef} />
        </section>

        {/* INPUT */}
        <footer className="mt-4">
          {chats[activeChat] ? (
            <div className="flex gap-3 items-center">
              <button onClick={toggleVoice} className="text-2xl">
                {listening ? <FiMicOff /> : <FiMic />}
              </button>

              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder="Type your message..."
                className={`flex-1 p-3 rounded-md outline-none ${isDark ? "bg-[#1b1b1b] text-white" : "bg-gray-200 text-black"}`}
              />

              <button
                onClick={handleSend}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md"
              >
                <FiSend />
              </button>
            </div>
          ) : (
            <div className="text-center opacity-60">No active chat — create a new chat.</div>
          )}
        </footer>
      </main>

      {/* RIGHT SIDEBAR */}
      <aside className={`w-64 p-4 border-l ${sidebarBgRight}`}>
        <h2 className="font-semibold mb-3">Suggestions</h2>
        <div className="flex flex-col gap-2">
          {[
            "Explain like I'm 10",
            "Summarize the text",
            "Give me 5 project ideas",
            "Write a study plan",
            "Optimize this code",
          ].map((s, i) => (
            <button
              key={i}
              onClick={() => setInput(s)}
              className={`text-left p-3 rounded-md ${isDark ? "bg-[#1b1b1b] text-white" : "bg-white border text-black"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
