import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SettingsProvider } from './context/SettingsContext';
import { Layout } from './components/Layout';
import { RecentPage } from './pages/RecentPage';
import { UploadPage } from './pages/UploadPage';
import { PhotoDetailPage } from './pages/PhotoDetailPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<RecentPage />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/photos/:uid/show" element={<PhotoDetailPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
}
