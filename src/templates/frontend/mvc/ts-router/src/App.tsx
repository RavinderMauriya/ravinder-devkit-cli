import MainLayout from "./layouts/MainLayout.tsx";
import AppRoutes from "./routes/AppRoutes.tsx";

export default function App() {
  return (
    <MainLayout>
      <AppRoutes />
    </MainLayout>
  );
}
