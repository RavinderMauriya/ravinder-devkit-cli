import MainLayout from "./shared/MainLayout.tsx";
import AppRoutes from "./routes/AppRoutes.tsx";

export default function App() {
  return (
    <MainLayout>
      <AppRoutes />
    </MainLayout>
  );
}
