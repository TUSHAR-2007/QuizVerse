import { createContext } from "react";

// Shares the signed-in student ({ user, setUser }) with every screen,
// so pages read it with useContext instead of receiving it through props.
export const UserContext = createContext({ user: null, setUser: () => {} });
