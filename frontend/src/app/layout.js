import Providers from '../components/Providers';
import '../styles/globals.css';

export const metadata = {
  title: 'Governance Platform',
  description: 'Decentralized On-Chain Governance and Voting Platform',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
