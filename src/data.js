export const NAV = [
  ['pipeline', 'Pipeline'],
  ['skills', 'Skills'],
  ['experience', 'Experience'],
  ['projects', 'Projects'],
  ['education', 'Education'],
  ['contact', 'Contact'],
]

export const TERMINAL = [
  { cls: 'dim', mark: '$', text: ' terraform apply' },
  { cls: 'ok', mark: '  ✓', text: ' vpc, subnets, security groups' },
  { cls: 'ok', mark: '  ✓', text: ' ec2, rds, s3, elb, auto scaling' },
  { cls: 'dim', mark: '$', text: ' helm upgrade --install app ./chart' },
  { cls: 'ok', mark: '  ✓', text: ' released to eks' },
  { cls: 'dim', mark: '$', text: ' aws cloudwatch describe-alarms' },
  { cls: 'ok', mark: '  ✓', text: ' all alarms OK' },
]

export const PIPELINE = [
  { label: 'Provision', title: 'Plan', items: ['Terraform modules', 'VPC, IAM design'] },
  { label: 'Integrate', title: 'Build', items: ['Jenkins', 'GitHub Actions', 'CodePipeline'] },
  { label: 'Package', title: 'Ship', items: ['Docker', 'Helm', 'Git, GitHub'] },
  { label: 'Operate', title: 'Run', items: ['EC2, EKS, Lambda', 'Auto Scaling, ELB', 'Multi-AZ failover, Ansible'] },
  { label: 'Watch', title: 'Observe', items: ['CloudWatch', 'Prometheus, Grafana', 'ELK, Splunk'] },
]

export const SKILLS = [
  ['Cloud platforms', ['AWS', 'Azure (basic)']],
  ['AWS services', ['EC2', 'S3', 'RDS', 'Lambda', 'VPC', 'IAM', 'Route 53', 'CloudFront', 'CloudWatch', 'Auto Scaling', 'ELB', 'EKS']],
  ['Infrastructure as Code', ['Terraform']],
  ['Configuration management', ['Ansible']],
  ['Containers and orchestration', ['Docker', 'Kubernetes (EKS)', 'Helm']],
  ['Networking and security', ['Security Groups', 'NACLs', 'VPN', 'VPC Peering', 'WAF', 'AWS Shield']],
  ['Disaster recovery', ['Multi-AZ failover', 'Automated backups', 'DR runbooks']],
  ['CI/CD', ['Jenkins', 'CodePipeline', 'GitHub Actions']],
  ['Monitoring and logging', ['Prometheus', 'Grafana', 'ELK Stack', 'CloudWatch', 'Splunk']],
  ['Programming and scripting', ['Python', 'Bash', 'PowerShell', 'AWS Lambda', 'PL/SQL']],
  ['Databases', ['SQL', 'MySQL']],
  ['Version control', ['Git', 'GitHub']],
]

export const JOBS = [
  {
    when: 'Aug 2025 – Apr 2026',
    title: 'Associate, AWS DevOps',
    org: 'The Zigma Technologies India (P) Ltd',
    points: [
      'Provisioned and managed scalable AWS infrastructure (EC2, VPC, S3, RDS, ELB, Auto Scaling) using Terraform.',
      'Built and maintained CI/CD pipelines with Jenkins, GitHub Actions and AWS CodePipeline for automated releases.',
      'Containerized applications with Docker and deployed microservices on Amazon EKS using Kubernetes and Helm.',
      'Implemented full-stack observability and alerting using CloudWatch, Prometheus, Grafana, ELK Stack and Splunk.',
      'Enforced cloud security using IAM least-privilege policies, Security Groups, NACLs, WAF, AWS Shield, VPN and VPC Peering.',
      'Configured Multi-AZ failover, automated backups and DR runbooks, automating operations with Python, Bash and Ansible.',
    ],
  },
  {
    when: 'Apr 2025 – Jun 2025',
    title: 'DevOps Engineer',
    org: 'Impact Infotech Pvt. Ltd',
    points: [
      'Deployed and maintained applications on AWS using EC2, S3 and RDS, with access managed through IAM and Security Groups.',
      'Supported CI/CD pipelines with Git, GitHub and Jenkins to automate build and deployment.',
      'Monitored application health and alerts with CloudWatch, and automated routine tasks with Bash and Python scripts.',
    ],
  },
  {
    when: 'Mar 2024 – Apr 2025',
    title: 'Intern, DevOps',
    org: 'VR Shivin Technologies',
    points: [
      'Supported deployment of applications on AWS EC2 and S3 and assisted in configuring VPC, IAM and Security Groups.',
      'Built basic CI/CD pipelines with Git, GitHub and Jenkins, and wrote Bash and Python scripts to automate routine tasks.',
      'Assisted in monitoring application health with CloudWatch and documenting environment setup and troubleshooting steps.',
    ],
  },
]

export const PROJECTS = [
  {
    client: 'Cigna Healthcare',
    domain: 'Healthcare',
    title: 'Cloud migration and deployment automation for a patient portal',
    points: [
      'Migrated the patient portal workloads to AWS using EC2, RDS and S3 with Multi-AZ deployment for high availability.',
      'Automated infrastructure provisioning with Terraform modules across dev, QA and production environments.',
      'Built Jenkins and GitHub Actions pipelines to automate build, test and deployment of containerized services.',
      'Secured the environment with IAM least-privilege roles, Security Groups, NACLs and WAF in line with healthcare data protection requirements.',
      'Implemented centralized logging and alerting using CloudWatch, Prometheus and Grafana for proactive issue detection.',
      'Documented DR runbooks and configured automated backups and failover to meet recovery objectives.',
    ],
    tags: ['Terraform', 'Jenkins', 'RDS', 'WAF'],
  },
  {
    client: 'Barclays',
    domain: 'Banking',
    title: 'Secure CI/CD and Kubernetes platform for digital banking',
    points: [
      'Deployed and managed containerized banking microservices on Amazon EKS using Docker, Kubernetes and Helm charts.',
      'Created end-to-end CI/CD pipelines with AWS CodePipeline and Jenkins, enabling faster and repeatable releases.',
      'Designed secure VPC architecture with private subnets, VPC Peering, VPN and controlled access through IAM and Security Groups.',
      'Configured Auto Scaling and ELB to handle peak transaction loads while maintaining performance and availability.',
      'Set up monitoring dashboards and alerts using ELK Stack, Splunk and Grafana to track application and cluster health.',
      'Automated configuration management and routine operations with Ansible, Python and Bash scripts.',
    ],
    tags: ['EKS', 'Helm', 'CodePipeline', 'Ansible'],
  },
]

export const CONTACT = {
  email: 'abishek.dev2333@gmail.com',
  phone: '+91 8825701513',
  tel: 'tel:+918825701513',
  linkedin: 'https://www.linkedin.com/in/abishek-m-55bba6441',
  github: 'https://github.com/Abishek-dev10',
  // Set to '' to open the visitor's mail app instead of sending in-page.
  endpoint: 'https://formsubmit.co/ajax/abishek.dev2333@gmail.com',
}

export const CV_FILE = 'Abishek_M_DevOps_Resume_W.docx'

export const CHAT = {
  // Which 3D character flies around: 'hero' (armored space-hero robot) or 'saucer' (little robot in a spaceship).
  character: 'hero',
  // The 3D robot ship flies around the page. Set to false to keep it parked in the bottom-right corner.
  roam: true,
  // Leave '' to use the built-in portfolio assistant (works offline, no API key).
  // To use a real AI model, point this at YOUR OWN serverless proxy (never put an API key in this file).
  // Contract: POST { messages: [{ role: 'user' | 'assistant', content: string }] }  ->  { reply: string }
  endpoint: '',
}

// the little character that walks the pipeline in the hero: change these to look like you
export const CHARACTER = {
  skin: '#d9a073',
  hair: '#14100f',
  hoodie: '#17171b',   // shirt colour (black)
  vest: '#7d7f86',     // grey waistcoat
  pants: '#15151a',
  glasses: false,
}
